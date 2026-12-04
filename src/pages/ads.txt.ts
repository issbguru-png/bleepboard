import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MEDIAVINE_LIVE, EZOIC_LIVE, EZOIC_ADSTXT_MANAGER_ID } from '../lib/monetization';

/**
 * ads.txt — the IAB authorised-sellers file.
 *
 * Generated rather than static, because a placeholder publisher ID is worse
 * than no file: crawlers treat an ads.txt with unrecognised entries as a
 * misconfiguration, and buyers may stop bidding on the inventory entirely.
 * With no ID configured this emits comments only, which is harmless.
 *
 * Mediavine maintains its own longer list — when you go live with them, take
 * the file contents from your Mediavine dashboard and add them here.
 *
 * NOTE, 2026-12-04: this route is generated but no longer served. Cloudflare
 * answers /ads.txt with a 301 to Ezoic's Ads.txt Manager, because Ezoic's
 * verifier checks for the redirect rather than reading the file. See
 * docs/dns-cloudflare.md. It is kept because the redirect is one dashboard
 * toggle away from being removed, and a site with no ads.txt route at all
 * would then be silently unsellable.
 */
export const GET: APIRoute = () => {
  const lines: string[] = [];

  if (EZOIC_LIVE) {
    // Ezoic's list is read from a committed file, not fetched here. Ezoic's own
    // docs offer a 301 to srv.adstxtmanager.com, which GitHub Pages cannot
    // serve (its redirects are meta refresh, and an ads.txt crawler reads bytes,
    // not HTML). Fetching at build time would be the other way, and it would
    // mean a flaky network call could empty this file and silently stop every
    // Ezoic partner bidding. So the list is committed and refreshed on a
    // schedule by .github/workflows/ads-txt.yml.
    // Only separate from a preceding block; Ezoic is first now that AdSense
    // is gone, and a leading blank line in an ads.txt is untidy at best.
    if (lines.length) lines.push('');
    lines.push(`# Ezoic, via Ads.txt Manager ${EZOIC_ADSTXT_MANAGER_ID}.`);
    lines.push('# Refreshed by .github/workflows/ads-txt.yml. Do not hand-edit data/ads-ezoic.txt.');
    try {
      const ezoic = readFileSync(resolve(process.cwd(), 'data/ads-ezoic.txt'), 'utf8').trim();
      if (ezoic) lines.push(ezoic);
    } catch {
      // Better a file that is short by Ezoic's lines than a build that fails,
      // but say so, because a silent omission here costs real bids.
      lines.push('# WARNING: data/ads-ezoic.txt is missing. Run the ads-txt workflow.');
    }
  }

  if (MEDIAVINE_LIVE) {
    lines.push('');
    lines.push('# Mediavine: paste the full list from your Mediavine dashboard below.');
    lines.push('# TODO (owner): Mediavine supplies dozens of authorised-seller lines.');
  }

  if (lines.length === 0) {
    lines.push('# No ad network configured yet.');
    lines.push('# Set AD_NETWORK in src/lib/monetization.ts and this');
    lines.push('# file will populate automatically on the next build.');
  }

  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
