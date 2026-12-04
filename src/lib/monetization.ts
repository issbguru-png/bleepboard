/**
 * Monetisation config — the single source of truth.
 *
 * Everything here is OFF until an ID is filled in. Each integration checks its
 * own ID before emitting a script tag, so a half-configured site ships nothing
 * broken and no empty ad frames.
 *
 * ── WHAT YOU NEED TO FILL IN ────────────────────────────────────────────────
 *   GA4_ID          Google Analytics 4 measurement ID, "G-XXXXXXXXXX"
 *   MEDIAVINE_ID    Mediavine site ID (they give you this at launch)
 *
 * ── AdSense was removed on 2026-12-04 ───────────────────────────────────────
 * It had never been approved for this domain and, more to the point, it could
 * never have served: AdSlot.astro was the only thing that rendered an ad unit
 * and nothing ever imported it, so the catalogue carried zero ad slots. The
 * publisher script and Google Funding Choices were loading on every page and
 * doing nothing but cost a request. Both are gone, along with the ads.txt
 * entry and the component. Nothing about the removal is reversible by a flag,
 * which is deliberate: a dormant ad stack that silently does nothing is worse
 * than no ad stack.
 *
 * ── EZOIC AND MEDIAVINE ARE MUTUALLY EXCLUSIVE ──────────────────────────────
 * Both are full-service and both take over the inventory. Pick one:
 *
 *   AD_NETWORK = 'ezoic'      → live since 2026-12-04, ships its own CMP
 *   AD_NETWORK = 'mediavine'  → full-service, ships its own CMP, but has a
 *                               traffic floor (Journey tier ~10k sessions/mo)
 *   AD_NETWORK = 'none'       → nothing loads
 */

export type AdNetwork = 'none' | 'ezoic' | 'mediavine';

/** Which ad network is live. Change this one line to switch. */
export const AD_NETWORK: AdNetwork = 'ezoic';

/** Google Analytics 4. Empty string = not loaded. */
export const GA4_ID = 'G-RE0Q1R4421';


/** Mediavine site ID. Empty string = not loaded. */
export const MEDIAVINE_ID = ''; // TODO: from your Mediavine dashboard

/**
 * Grow by Mediavine (faves.grow.me).
 *
 * OFF: Mediavine requires a site to be 120 days old before Grow is eligible.
 * Bleepboard's first commit was 2026-08-25, so the earliest it qualifies is
 * roughly 2026-12-23. Installed and then switched off on 2026-09-12 rather
 * than deleted, because the wiring is the slow part and the date will come.
 *
 * TO TURN BACK ON, once eligible: restore the id below. That single change
 * brings back the script tag in Analytics.astro, the dedicated section in the
 * privacy policy, and Grow's contribution to TRACKING_LIVE. Nothing else needs
 * editing. Remember to move POLICY_EFFECTIVE at the same time, since the
 * privacy policy changes when this flips.
 *
 *   export const GROW_SITE_ID = 'U2l0ZTo5NWRhYjQ3YS1iMTZmLTQwNzktODRkMS1mZWY3YzhmNDhiYTI=';
 *   (decodes to Site:95dab47a-b16f-4079-84d1-fef7c8f48ba2)
 *
 * Note for whoever flips it: Grow is Mediavine's free engagement product, not
 * the Mediavine ad network, so it does NOT trip the exclusivity note above.
 * AD_NETWORK can stay 'ezoic'.
 */
export const GROW_SITE_ID = '';

/**
 * Ezoic.
 *
 * bleepboard.com was added to the Ezoic account on 2026-12-04 and integrated
 * by JavaScript, which is the only option Ezoic now offers new sites. Nothing
 * here touches DNS, so the Dynadot MX records that make dmca@bleepboard.com
 * reachable are untouched.
 *
 * Ezoic serves its own consent platform (gatekeeperconsent.com), which is IAB
 * TCF certified. It is now the only CMP on the site: Google Funding Choices
 * was removed with the rest of the AdSense stack, which also settles the
 * problem of two consent tools asking the same EEA visitor twice and getting
 * two answers that disagree.
 */
export const EZOIC_LIVE = AD_NETWORK === 'ezoic';

/** Ads.txt Manager account that serves this domain's authorised-seller list.
 *  From the Ezoic setup flow: srv.adstxtmanager.com/19390/bleepboard.com */
export const EZOIC_ADSTXT_MANAGER_ID = '19390';

/**
 * COPPA / child-directed treatment.
 *
 * This catalogue is Roblox, FNAF, SpongeBob and Minecraft audio. COPPA turns on
 * who the audience actually IS, not how you classify the site. If a meaningful
 * share of visitors are under 13, tagging the site child-directed is the safer
 * call — it disables personalised ads and lowers RPM, but the alternative is
 * regulatory exposure. Worth taking advice rather than guessing.
 *
 * true  → sends tagForChildDirectedTreatment, non-personalised ads only
 * false → standard treatment
 *
 * DECISION (owner, 2026-08-26): false — standard treatment.
 * This was chosen deliberately, not left at a default.
 *
 * Worth revisiting if GA4 audience data later shows the visitor base skewing
 * heavily under 13, since COPPA attaches to who the audience actually is
 * rather than how the site is classified. The switch is this one line.
 */
export const CHILD_DIRECTED = false;

/** Derived flags — don't edit these. */
export const ADS_LIVE = AD_NETWORK !== 'none';
export const ANALYTICS_LIVE = GA4_ID !== '';
export const GROW_LIVE = GROW_SITE_ID !== '';
export const MEDIAVINE_LIVE = AD_NETWORK === 'mediavine' && MEDIAVINE_ID !== '';

/** Anything that sets a cookie or an ad identifier is live. Drives the policy. */
export const TRACKING_LIVE = ADS_LIVE || ANALYTICS_LIVE || GROW_LIVE;

/** A consent tool is actually on the page. Both remaining networks ship their
 *  own, so this is simply whether either is running. /privacy/ uses it to
 *  decide whether it may offer a "reopen the banner" control, which must never
 *  be shown when there is no banner to reopen. */
export const CONSENT_TOOL_LIVE = EZOIC_LIVE || MEDIAVINE_LIVE;

/** Date the privacy policy last materially changed. */
export const POLICY_EFFECTIVE = '2026-09-12';
