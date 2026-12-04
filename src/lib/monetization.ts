/**
 * Monetisation config — the single source of truth.
 *
 * Everything here is OFF until an ID is filled in. Each integration checks its
 * own ID before emitting a script tag, so a half-configured site ships nothing
 * broken and no empty ad frames.
 *
 * ── WHAT YOU NEED TO FILL IN ────────────────────────────────────────────────
 *   GA4_ID          Google Analytics 4 measurement ID, "G-XXXXXXXXXX"
 *   ADSENSE_ID      AdSense publisher ID, "ca-pub-0000000000000000"
 *   MEDIAVINE_ID    Mediavine site ID (they give you this at launch)
 *   PUBLISHER_DOMAIN Used in public/ads.txt — must match your AdSense account
 *
 * ── IMPORTANT: ADSENSE AND MEDIAVINE ARE NORMALLY MUTUALLY EXCLUSIVE ────────
 * Mediavine is full-service ad management — it takes over the ad slots and
 * generally requires exclusivity on the inventory it runs. Serving raw AdSense
 * units alongside it usually breaches their terms. Pick one:
 *
 *   AD_NETWORK = 'adsense'    → self-managed, no traffic minimum, you own the CMP
 *   AD_NETWORK = 'mediavine'  → full-service, higher RPM, ships its own CMP,
 *                               but has a traffic floor (Journey tier ~10k
 *                               sessions/mo, main programme far higher)
 *   AD_NETWORK = 'none'       → nothing loads
 *
 * Set both IDs if you like; only AD_NETWORK decides what actually runs.
 */

export type AdNetwork = 'none' | 'adsense' | 'mediavine';

/** Which ad network is live. Change this one line to switch. */
export const AD_NETWORK: AdNetwork = 'adsense';

/** Google Analytics 4. Empty string = not loaded. */
export const GA4_ID = 'G-RE0Q1R4421';

/** AdSense publisher ID. Empty string = not loaded. */
export const ADSENSE_ID = 'ca-pub-9795227844443219';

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
 * AD_NETWORK can stay 'adsense'.
 */
export const GROW_SITE_ID = '';

/**
 * Google Funding Choices / Privacy & Messaging is Google's own CMP. It is
 * IAB TCF certified, free, and the practical choice if you run AdSense.
 * You still have to create the message in the AdSense UI; this only loads it.
 * Uses ADSENSE_ID, so no extra value needed — just switch it on.
 */
export const USE_GOOGLE_CMP = true;

/**
 * Ezoic.
 *
 * bleepboard.com was added to the Ezoic account on 2026-12-04 and integrated
 * by JavaScript, which is the only option Ezoic now offers new sites. Nothing
 * here touches DNS, so the Dynadot MX records that make dmca@bleepboard.com
 * reachable are untouched.
 *
 * EZOIC_LIVE stands the Google ad stack down, and that is deliberate rather
 * than tidy-mindedness. Ezoic serves its own consent platform
 * (gatekeeperconsent.com) and Google Funding Choices is already here. Two CMPs
 * on one page means a visitor in the EEA can be asked twice and the two
 * answers can disagree, which is worse than either alone. Only one can win,
 * Ezoic's integration requires theirs, and AdSense has never been approved for
 * this domain, so Google's CMP is currently guarding revenue that does not
 * exist. Set EZOIC_LIVE to false to put the Google stack back exactly as it
 * was; nothing else needs changing.
 */
export const EZOIC_LIVE = true;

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
export const ADSENSE_LIVE = AD_NETWORK === 'adsense' && ADSENSE_ID !== '' && !EZOIC_LIVE;
export const GROW_LIVE = GROW_SITE_ID !== '';
export const MEDIAVINE_LIVE = AD_NETWORK === 'mediavine' && MEDIAVINE_ID !== '';

/** Anything that sets a cookie or an ad identifier is live. Drives the policy. */
export const TRACKING_LIVE = ADS_LIVE || ANALYTICS_LIVE || GROW_LIVE;
/** Google's CMP only runs when Google is the one serving ads. See EZOIC_LIVE. */
export const GOOGLE_CMP_LIVE = USE_GOOGLE_CMP && ADSENSE_ID !== '' && !EZOIC_LIVE;

/** Date the privacy policy last materially changed. */
export const POLICY_EFFECTIVE = '2026-09-12';
