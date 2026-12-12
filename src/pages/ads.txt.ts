import type { APIRoute } from 'astro';
import { MEDIAVINE_LIVE } from '../lib/monetization';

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
 * NOTE, 2026-12-12: Ezoic was removed, along with data/ads-ezoic.txt and the
 * workflow that refreshed it. Cloudflare may still answer /ads.txt with a 301
 * to Ezoic's Ads.txt Manager until that Redirect Rule is deleted in the
 * dashboard (see docs/dns-cloudflare.md). Once it is, this route is what
 * crawlers get.
 */
export const GET: APIRoute = () => {
  const lines: string[] = [];

  if (MEDIAVINE_LIVE) {
    // Only separate from a preceding block; a leading blank line is untidy.
    if (lines.length) lines.push('');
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
