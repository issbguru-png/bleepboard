/**
 * Measured download counts, from GA4.
 *
 * These are real numbers, which is the whole point of having them. The site
 * has never counted plays: `plays` in a sound's JSON is an editorial weight
 * and content.config.ts forbids displaying it as a statistic. Downloads are
 * different. GA4 enhanced measurement records a `file_download` event on
 * every MP3 link, so there is a genuine figure per clip and it can be shown.
 *
 * What the number is, exactly: clicks on a download link recorded by GA4
 * between the dates in the data file, not completed transfers, and not plays.
 * Anyone blocking analytics is not counted. Pages that state a figure say so
 * in those terms rather than implying more precision than exists.
 */
import raw from '../../data/downloads.json';

export const DOWNLOADS: Record<string, number> = raw.counts;
export const DOWNLOADS_MEASURED = raw._measured;
export const DOWNLOADS_FROM = raw._range.split(' to ')[0];
export const DOWNLOADS_TO = raw._range.split(' to ')[1];
export const DOWNLOADS_TOTAL = raw._total_events;
export const DOWNLOADS_FILES = raw._distinct_files;
/** Clips below this were not published: the tail is all single digits and a
 *  noisy number is worse than no number. */
export const DOWNLOADS_FLOOR = 19;

/** Measured downloads for a clip, or undefined when it is below the floor. */
export const downloadsFor = (slug: string): number | undefined => DOWNLOADS[slug];

/** The measurement window, phrased to follow "between": "25 August and 23 December 2026". */
export function downloadWindow(): string {
  const fmt = (d: string, withYear = false) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}),
    });
  return `${fmt(DOWNLOADS_FROM)} and ${fmt(DOWNLOADS_TO, true)}`;
}
