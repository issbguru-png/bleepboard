/**
 * Measured properties of each MP3, from ffprobe and ffmpeg volumedetect.
 *
 * Every value here was read off the actual file in public/audio, which is the
 * point: it is the one thing on a sound page that no other site can copy,
 * because it describes our encode of the clip rather than the clip itself.
 *
 * `louderThan` is the share of the catalogue a clip beats on mean level. Mean
 * rather than peak, because a single spike does not make a clip loud and this
 * board is full of clips with one spike. It is precomputed in the data file so
 * no page has to sort 609 numbers to render one figure.
 */
import raw from '../../data/audio-stats.json';

export interface AudioStat {
  seconds: number; bytes: number; kbps: number; hz: number;
  channels: number; peakDb?: number; meanDb?: number; louderThan?: number;
}

export const AUDIO_STATS: Record<string, AudioStat> = raw.clips as Record<string, AudioStat>;
export const AUDIO_MEASURED = raw._measured;
export const AUDIO_FILES = raw._files;

export const statFor = (slug: string): AudioStat | undefined => AUDIO_STATS[slug];

/** "33 KB", "1.2 MB". Sizes here are small enough that KB is usually right. */
export function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}

/**
 * Loudness in words, and only where the number earns a word.
 *
 * Most clips sit in the middle and get the bare percentile, because inventing
 * an adjective for the 48th percentile would be filler. The top and bottom get
 * a qualifier because there it is genuinely useful: 22% of this catalogue is
 * mastered to the ceiling and a visitor reaching for headphones deserves the
 * warning.
 */
export function loudness(pct: number): { pct: number; note?: string } {
  if (pct >= 95) return { pct, note: 'turn it down first' };
  if (pct <= 10) return { pct, note: 'you may need the volume up' };
  return { pct };
}
