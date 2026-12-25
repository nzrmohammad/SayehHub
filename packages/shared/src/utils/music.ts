export type MusicProvider =
  'spotify' | 'soundcloud' | 'apple_music' | 'youtube_music' | 'radiojavan' | 'youtube';

export interface DetectedMusicLink {
  url: string;
  provider: MusicProvider;
  label: string;
}

const MUSIC_PROVIDERS: { provider: MusicProvider; label: string; hosts: string[] }[] = [
  { provider: 'spotify', label: 'Spotify', hosts: ['open.spotify.com', 'spotify.link'] },
  { provider: 'soundcloud', label: 'SoundCloud', hosts: ['soundcloud.com', 'on.soundcloud.com'] },
  { provider: 'apple_music', label: 'Apple Music', hosts: ['music.apple.com'] },
  { provider: 'youtube_music', label: 'YouTube Music', hosts: ['music.youtube.com'] },
  {
    provider: 'radiojavan',
    label: 'RadioJavan',
    hosts: ['radiojavan.com', 'play.radiojavan.com', 'rj.app'],
  },
  { provider: 'youtube', label: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
];

const URL_EXTRACT_REGEX = /https?:\/\/[^\s<>'"]+/gi;
const URL_HOST_REGEX = /^(https?):\/\/([^/?#]+)/i;

function matchProvider(rawUrl: string): DetectedMusicLink | null {
  const m = URL_HOST_REGEX.exec(rawUrl);
  if (!m?.[2]) return null;
  const host = m[2]
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/:\d+$/, '');
  for (const entry of MUSIC_PROVIDERS) {
    if (entry.hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
      return { url: rawUrl, provider: entry.provider, label: entry.label };
    }
  }
  return null;
}

/**
 * Detects the first recognized music streaming URL inside a message body.
 */
export function detectMusicLink(text: string | null | undefined): DetectedMusicLink | null {
  if (!text) return null;
  const matches = text.match(URL_EXTRACT_REGEX);
  if (!matches) return null;
  for (const candidate of matches) {
    const cleaned = candidate.replace(/[.,;:!?)]+$/, '');
    const hit = matchProvider(cleaned);
    if (hit) return hit;
  }
  return null;
}

/**
 * Returns true when every URL in the message belongs to a trusted music streaming host
 * (and there are no raw Telegram @handles), allowing music links even when `blockLinks` is on.
 */
export function isMusicLinkOnly(text: string | null | undefined): boolean {
  if (!text) return false;
  if (/@[a-zA-Z0-9_]{4,}/.test(text) || /t\.me\//i.test(text)) return false;
  const matches = text.match(URL_EXTRACT_REGEX);
  if (!matches || matches.length === 0) return false;
  return matches.every((candidate) => {
    const cleaned = candidate.replace(/[.,;:!?)]+$/, '');
    return matchProvider(cleaned) !== null;
  });
}

/**
 * Builds a clean, searchable display string for Telegram `audio` messages
 * using performer/title metadata when no caption is provided.
 */
function nonEmpty(value?: string): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function formatAudioDisplayText(input: {
  performer?: string | undefined;
  title?: string | undefined;
  caption?: string | undefined;
}): string | null {
  const caption = nonEmpty(input.caption);
  const performer = nonEmpty(input.performer);
  const title = nonEmpty(input.title);
  const meta = performer && title ? `${performer} — ${title}` : (title ?? performer);

  if (caption && meta && !caption.includes(meta)) {
    return `${meta}\n${caption}`;
  }
  return caption ?? meta;
}
