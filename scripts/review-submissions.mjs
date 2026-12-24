#!/usr/bin/env node
/**
 * The review gate for visitor submissions.
 *
 *   node scripts/review-submissions.mjs --list
 *   node scripts/review-submissions.mjs --pull            # from Cloudflare, after migration
 *   node scripts/review-submissions.mjs --accept <id> --slug <slug> --category <cat>
 *   node scripts/review-submissions.mjs --reject <id> --reason "..." [--redact]
 *
 * --redact moves the title and origin note to the gitignored sidecar when the
 * submitted text itself is what the refusal is about, such as a clip titled
 * with somebody's name. The reviewed/ directory is tracked and the repository
 * is public.
 *
 * This is the only path from a submission to the published site. /upload/ tells
 * visitors a person listens to every clip before it goes up, and this script is
 * what makes that true rather than a claim.
 *
 * It deliberately will NOT write the blurb for you. Accepting a clip leaves the
 * sound JSON with an empty blurb, and `npm run audit` fails until a human has
 * written one. The copy is the site's whole argument (docs/writing-blurbs.md),
 * and a submission queue is exactly where templated filler would start.
 *
 * It also will not invent a contributor. A contributor file is created only
 * from a submission record naming them, because that record is what a takedown
 * notice is answered with and what decides whether a clip was stored at the
 * direction of a user. Attribution is a factual claim, not a label.
 *
 * ── THE QUEUE ───────────────────────────────────────────────────────────────
 * Two sources, same shape:
 *   data/submissions/*.json  local files, for anything that arrives by hand.
 *   Cloudflare KV            what the Worker writes; --pull drains it here.
 *                            Audio and metadata both live in KV, see
 *                            workers/submit/handler.ts for why.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, renameSync, rmSync } from 'node:fs';
import { resolve, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const QUEUE = resolve(root, 'data/submissions');
const DONE = resolve(QUEUE, 'reviewed');
const SOUNDS = resolve(root, 'src/content/sounds');
const CONTRIBUTORS = resolve(root, 'src/content/contributors');
const AUDIO = resolve(root, 'public/audio');

const RED = '\x1b[31m', YEL = '\x1b[33m', GRN = '\x1b[32m', DIM = '\x1b[2m', OFF = '\x1b[0m';

/* The reviewed/ record is TRACKED IN GIT and this repository is PUBLIC.
 *
 * A submission carries `contact`, `ip` and `userAgent`. Writing those into
 * reviewed/ publishes them. That is not hypothetical: of the first 26
 * submissions, reviewed on 2026-11-21, four left an address and three of the
 * four were school accounts (student.upperdarbysd.org, docostudents.org,
 * students.d303.org). Children's email addresses and their IPs, in a public
 * repository, permanently, in the git history where deleting the file does
 * not remove them.
 *
 * So the record splits in two. The sanitised half is the moderation evidence
 * and is tracked: what was sent, who said they made it, what we decided and
 * why. The private half holds the identifiers, sits beside it under a
 * .private.json name, and is gitignored. Nothing of evidential value is lost
 * and nothing identifying is published. */
const PRIVATE_FIELDS = ['contact', 'ip', 'userAgent'];

/* The submitter's name is private on a REJECTION and public on an ACCEPTANCE.
 *
 * That asymmetry is the whole point. Somebody consents to their name being
 * published when their clip is, and the contributor page is the reward for
 * sending one in. Nobody consents to a public, permanent record saying their
 * submission was refused and why.
 *
 * It is also not reliably a name. The field is free text labelled "Name to
 * credit you as", and on 2026-11-21 a submitter filled it with their email
 * address, which then went into a public commit because the split at the time
 * only covered `contact`. A field that can contain anything has to be treated
 * as if it does. */
const PRIVATE_ON_REJECT = ['contributorName'];

/* Fields that usually belong in the public record but sometimes cannot be.
 *
 * A submission's own title and origin note are evidence and normally stay.
 * But a clip refused BECAUSE its text names or abuses somebody puts that text
 * in the tracked record, and committing it republishes exactly what the
 * refusal was for, permanently, in a public repository. Caught on 2026-12-24
 * on a submission titled with two apparent real names: the earlier split
 * covered contact, ip and user agent and never considered that the title
 * itself carries personal information.
 *
 * Pass --redact on a rejection to move these to the private sidecar. Use it
 * when the text is the problem, not merely when the clip is. */
const REDACTABLE_FIELDS = ['title', 'sourceNote'];
function split(sub, redact = false, rejecting = false) {
  const pub = { ...sub };
  const priv = {};
  const fields = rejecting ? [...PRIVATE_FIELDS, ...PRIVATE_ON_REJECT] : PRIVATE_FIELDS;
  for (const f of fields) {
    if (sub[f] !== undefined) priv[f] = sub[f];
    delete pub[f];
  }
  if (redact) {
    for (const f of REDACTABLE_FIELDS) {
      if (sub[f] !== undefined) priv[f] = sub[f];
      pub[f] = '[withheld: the submitted text is the reason for refusal]';
    }
    pub.redacted = true;
  }
  delete pub.file;
  return { pub, priv };
}
/** Writes the public record and, when there is anything to protect, the
 *  gitignored private sidecar next to it. */
function writeReviewed(id, pub, priv) {
  writeFileSync(resolve(DONE, `${id}.json`), JSON.stringify(pub, null, 2) + '\n');
  if (Object.keys(priv).length)
    writeFileSync(resolve(DONE, `${id}.private.json`), JSON.stringify({ id, ...priv }, null, 2) + '\n');
}

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : undefined;
};

for (const d of [QUEUE, DONE, CONTRIBUTORS]) if (!existsSync(d)) mkdirSync(d, { recursive: true });

const queue = () =>
  readdirSync(QUEUE)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ file: resolve(QUEUE, f), ...JSON.parse(readFileSync(resolve(QUEUE, f), 'utf8')) }));

/** Slug from a display name, used for the contributor id. Collisions get a
 *  numeric suffix rather than silently merging two different people. */
function contributorId(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'contributor';
  let id = base;
  let n = 2;
  while (existsSync(resolve(CONTRIBUTORS, `${id}.json`))) {
    const existing = JSON.parse(readFileSync(resolve(CONTRIBUTORS, `${id}.json`), 'utf8'));
    if (existing.name === name) return id; // same person submitting again
    id = `${base}-${n++}`;
  }
  return id;
}

function listQueue() {
  const items = queue();
  if (!items.length) {
    console.log(`${DIM}Nothing waiting. Submissions land in data/submissions/.${OFF}`);
    return;
  }
  console.log(`\n${items.length} waiting:\n`);
  for (const s of items) {
    console.log(`  ${YEL}${s.id}${OFF}  ${s.title}`);
    console.log(`    by        ${s.contributorName}${s.contact ? ` <${s.contact}>` : ''}`);
    console.log(`    source    ${s.sourceNote}`);
    console.log(`    file      ${s.audioFile ?? '(missing)'}  ${s.bytes ? `${Math.round(s.bytes / 1024)} KB` : ''}`);
    console.log(`    sent      ${s.submittedAt}\n`);
  }
  console.log(`${DIM}Listen to the file, check it against the refusal list in`);
  console.log(`docs/writing-blurbs.md, then --accept or --reject.${OFF}\n`);
}

function pull() {
  // Drains the Worker's KV into the local queue so review happens against real
  // files on disk rather than through a dashboard.
  console.log('Pulling pending submissions from Cloudflare KV…');
  // --remote is not optional. Wrangler 4 points KV commands at LOCAL storage by
  // default, so without it `key list` returns [] against a namespace that is
  // full of real submissions, and this reports "Pulled 0" forever while the
  // queue silently backs up. Cost an hour to find; do not drop it.
  const CFG = ['--remote', '--config', 'workers/submit/wrangler.toml'];
  const wrangler = (args) =>
    execFileSync('npx', ['wrangler', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  // Same call without an encoding, so stdout comes back as a Buffer. `kv key
  // get` has no --path in wrangler 4: it writes the raw value to stdout, and
  // reading that as utf8 silently mangles every byte above 0x7f, which for an
  // MP3 is most of them. The file looks plausible and will not play.
  const wranglerBin = (args) =>
    execFileSync('npx', ['wrangler', ...args], { cwd: root, maxBuffer: 64 * 1024 * 1024 });

  let keys;
  try {
    keys = JSON.parse(wrangler(['kv', 'key', 'list', '--binding', 'SUBMISSIONS_KV', '--prefix', 'submission:', ...CFG]))
      .map((k) => k.name);
  } catch {
    console.error(`${RED}Could not reach Cloudflare KV.${OFF}`);
    console.error(`${DIM}Run \`npx wrangler login\` first. If that is fine, check the binding id in`);
    console.error(`workers/submit/wrangler.toml matches the namespace that exists.${OFF}`);
    process.exit(1);
  }

  let n = 0;
  for (const key of keys) {
    const rec = JSON.parse(wrangler(['kv', 'key', 'get', key, '--binding', 'SUBMISSIONS_KV', ...CFG]));
    if (rec.status !== 'pending') continue;
    const audio = `${rec.id}.${rec.ext}`;
    const bytes = wranglerBin(['kv', 'key', 'get', `audio:${rec.id}`, '--binding', 'SUBMISSIONS_KV', ...CFG]);
    writeFileSync(resolve(QUEUE, audio), bytes);
    writeFileSync(resolve(QUEUE, `${rec.id}.json`), JSON.stringify({ ...rec, audioFile: audio }, null, 2) + '\n');
    n++;
  }
  console.log(`${GRN}Pulled ${n}.${OFF} Run --list.`);
}

function accept() {
  const id = val('--accept');
  const slug = val('--slug');
  const category = val('--category');
  if (!slug || !/^[a-z0-9-]{2,60}$/.test(slug)) {
    console.error(`${RED}--slug is required: lowercase, digits and hyphens.${OFF}`);
    process.exit(1);
  }
  if (!category) {
    console.error(`${RED}--category is required.${OFF}`);
    process.exit(1);
  }
  const cats = readdirSync(resolve(root, 'src/content/categories')).map((f) => basename(f, '.json'));
  if (!cats.includes(category)) {
    console.error(`${RED}Unknown category "${category}".${OFF} One of: ${cats.join(', ')}`);
    process.exit(1);
  }
  if (existsSync(resolve(SOUNDS, `${slug}.json`))) {
    console.error(`${RED}A sound called "${slug}" already exists.${OFF}`);
    process.exit(1);
  }

  const sub = queue().find((s) => s.id === id);
  if (!sub) {
    console.error(`${RED}No submission ${id} in the queue.${OFF}`);
    process.exit(1);
  }
  const audioSrc = resolve(QUEUE, sub.audioFile ?? '');
  if (!sub.audioFile || !existsSync(audioSrc)) {
    console.error(`${RED}Audio file for ${id} is missing from data/submissions/.${OFF}`);
    process.exit(1);
  }
  if (extname(audioSrc) !== '.mp3') {
    console.error(`${RED}Convert to MP3 before accepting.${OFF} The site serves .mp3 only.`);
    console.error(`${DIM}  ffmpeg -i "${audioSrc}" -codec:a libmp3lame -b:a 128k "${resolve(QUEUE, slug + '.mp3')}"${OFF}`);
    process.exit(1);
  }

  // Contributor, created from the submission and only from the submission.
  const cid = contributorId(sub.contributorName);
  const cFile = resolve(CONTRIBUTORS, `${cid}.json`);
  if (!existsSync(cFile)) {
    writeFileSync(cFile, JSON.stringify({
      name: sub.contributorName,
      editorial: false,
      joined: sub.submittedAt ?? new Date().toISOString(),
    }, null, 2) + '\n');
    console.log(`${GRN}New contributor${OFF} ${cid}`);
  }

  copyFileSync(audioSrc, resolve(AUDIO, `${slug}.mp3`));

  writeFileSync(resolve(SOUNDS, `${slug}.json`), JSON.stringify({
    title: sub.title,
    category,
    tags: [],
    duration: 0,
    audio: `/audio/${slug}.mp3`,
    // Left empty on purpose. The audit fails until somebody writes it, which
    // is the point: see the note at the top of this file.
    blurb: '',
    origin: '',
    added: new Date().toISOString(),
    featured: false,
    plays: 0,
    contributor: cid,
    sourceNote: sub.sourceNote,
  }, null, 2) + '\n');

  const { pub, priv } = split(sub);
  writeReviewed(sub.id, { ...pub, status: 'accepted', slug, reviewedAt: new Date().toISOString() }, priv);
  rmSync(sub.file, { force: true });
  renameSync(audioSrc, resolve(DONE, basename(audioSrc)));

  console.log(`\n${GRN}Accepted${OFF} ${id} as ${slug}, credited to ${sub.contributorName}.`);
  console.log(`\n${YEL}Three things left, and the build fails until they are done:${OFF}`);
  console.log(`  1. Write the blurb in src/content/sounds/${slug}.json (70-110 words).`);
  console.log(`  2. Set "duration" to the real length in seconds.`);
  console.log(`  3. Add tags, and fill "origin" from what the submitter told you.`);
  console.log(`\n${DIM}Then: npm run audit && npm run build${OFF}\n`);
}

function reject() {
  const id = val('--reject');
  const reason = val('--reason') ?? '';
  const sub = queue().find((s) => s.id === id);
  if (!sub) {
    console.error(`${RED}No submission ${id} in the queue.${OFF}`);
    process.exit(1);
  }
  const { pub, priv } = split(sub, has('--redact'), true);
  writeReviewed(id, { ...pub, status: 'rejected', reason, reviewedAt: new Date().toISOString() }, priv);
  // The raw submission file still holds the identifiers, so it is removed
  // rather than parked in reviewed/ where it would be committed.
  rmSync(sub.file, { force: true });
  const audio = resolve(QUEUE, sub.audioFile ?? '');
  if (sub.audioFile && existsSync(audio)) renameSync(audio, resolve(DONE, basename(audio)));
  console.log(`${GRN}Rejected${OFF} ${id}.${reason ? ` Reason recorded: ${reason}` : ''}`);
  if (sub.contact) console.log(`${DIM}They left ${sub.contact}, so tell them.${OFF}`);
}

if (has('--pull')) pull();
else if (has('--accept')) accept();
else if (has('--reject')) reject();
else listQueue();
