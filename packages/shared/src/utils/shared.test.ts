import { describe, expect, it } from 'vitest';
import { decodeCallback, encodeCallback } from './callback.js';
import { escapeHtml } from './html.js';
import { formatAnonymousAlias } from './alias.js';
import { detectMusicLink, formatAudioDisplayText, isMusicLinkOnly } from './music.js';
import {
  containsExternalLink,
  containsPhishingPattern,
  isWithinQuietHours,
  normalizeForFilter,
} from './text.js';

describe('isWithinQuietHours', () => {
  it('supports daytime and overnight windows', () => {
    expect(isWithinQuietHours(3, 1, 8)).toBe(true);
    expect(isWithinQuietHours(9, 1, 8)).toBe(false);
    expect(isWithinQuietHours(23, 22, 7)).toBe(true);
    expect(isWithinQuietHours(5, 22, 7)).toBe(true);
    expect(isWithinQuietHours(12, 22, 7)).toBe(false);
    expect(isWithinQuietHours(12, null, null)).toBe(false);
  });
});

describe('containsExternalLink', () => {
  it('detects URLs, telegram links, and handles', () => {
    expect(containsExternalLink('ببین https://example.com')).toBe(true);
    expect(containsExternalLink('t.me/somechannel')).toBe(true);
    expect(containsExternalLink('@someuser123')).toBe(true);
    expect(containsExternalLink('سلام این یه پیام عادیه')).toBe(false);
  });

  it('detects common phishing patterns', () => {
    expect(containsPhishingPattern('https://bit.ly/free-gift')).toBe(true);
    expect(containsPhishingPattern('لطفا کد ورود تلگرام را بفرست')).toBe(true);
    expect(containsPhishingPattern('سلام! این آهنگ خوبه')).toBe(false);
  });
});

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml('<script>"test" & \'x\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot; &amp; &#39;x&#39;&lt;/script&gt;',
    );
  });
});

describe('normalizeForFilter', () => {
  it('normalizes Arabic variants, ZWNJ, and whitespace', () => {
    expect(normalizeForFilter('  كيـتاب\u200c يار  ')).toBe('کیـتاب یار');
    expect(normalizeForFilter('SPAM  كلمه')).toBe('spam کلمه');
  });
});

describe('callback codec', () => {
  it('round-trips supported callback actions', () => {
    const sampleId = 'cm4abc1234567890123456789';
    expect(decodeCallback(encodeCallback({ type: 'menu' }))).toEqual({ type: 'menu' });
    expect(decodeCallback(encodeCallback({ type: 'settings' }))).toEqual({ type: 'settings' });
    for (const filter of [
      'all',
      'unread',
      'starred',
      'requests',
      'unanswered',
      'media',
      'pinned',
    ] as const) {
      expect(decodeCallback(encodeCallback({ type: 'history', filter }))).toEqual({
        type: 'history',
        filter,
      });
      expect(decodeCallback(encodeCallback({ type: 'history', filter, cursor: sampleId }))).toEqual(
        {
          type: 'history',
          filter,
          cursor: sampleId,
        },
      );
    }
    expect(decodeCallback(encodeCallback({ type: 'search_prompt' }))).toEqual({
      type: 'search_prompt',
    });
    expect(decodeCallback(encodeCallback({ type: 'delete_all_read' }))).toEqual({
      type: 'delete_all_read',
    });
    expect(decodeCallback(encodeCallback({ type: 'links_list' }))).toEqual({
      type: 'links_list',
    });
    expect(decodeCallback(encodeCallback({ type: 'link_alias', linkId: sampleId }))).toEqual({
      type: 'link_alias',
      linkId: sampleId,
    });
    expect(decodeCallback(encodeCallback({ type: 'word_delete', wordId: sampleId }))).toEqual({
      type: 'word_delete',
      wordId: sampleId,
    });
    expect(
      decodeCallback(encodeCallback({ type: 'admin_report_ban', reportId: sampleId })),
    ).toEqual({
      type: 'admin_report_ban',
      reportId: sampleId,
    });
    expect(
      decodeCallback(encodeCallback({ type: 'react', index: 2, messageId: sampleId })),
    ).toEqual({
      type: 'react',
      index: 2,
      messageId: sampleId,
    });
  });

  it('throws when callback_data exceeds 64 UTF-8 bytes', () => {
    expect(() =>
      encodeCallback({ type: 'history', filter: 'all', cursor: 'x'.repeat(70) }),
    ).toThrow(RangeError);
    expect(() => encodeCallback({ type: 'view', messageId: 'ی'.repeat(32) })).toThrow(RangeError);
  });

  it('returns null for unknown payloads', () => {
    expect(decodeCallback('unknown:action')).toBeNull();
    expect(decodeCallback('h:a:')).toBeNull();
  });
});

describe('formatAnonymousAlias', () => {
  it('formats alias numbers with Persian digits', () => {
    expect(formatAnonymousAlias(14)).toBe('ناشناس #۱۴');
  });
});

describe('music helpers', () => {
  it('detects supported streaming platforms', () => {
    expect(detectMusicLink('گوش کن https://open.spotify.com/track/123abc')).toEqual({
      url: 'https://open.spotify.com/track/123abc',
      provider: 'spotify',
      label: 'Spotify',
    });
    expect(detectMusicLink('https://soundcloud.com/artist/song')).toEqual({
      url: 'https://soundcloud.com/artist/song',
      provider: 'soundcloud',
      label: 'SoundCloud',
    });
    expect(detectMusicLink('https://example.com/spam')).toBeNull();
  });

  it('allows music-only links while rejecting mixed or handle spam', () => {
    expect(isMusicLinkOnly('اینو بشنو https://youtu.be/dQw4w9WgXcQ')).toBe(true);
    expect(isMusicLinkOnly('https://open.spotify.com/track/1 https://spam.com')).toBe(false);
    expect(isMusicLinkOnly('https://open.spotify.com/track/1 @spamchannel')).toBe(false);
    expect(isMusicLinkOnly('سلام چطوری')).toBe(false);
  });

  it('formats Telegram audio performer and title cleanly', () => {
    expect(formatAudioDisplayText({ performer: 'Shadmehr', title: 'Taghdir' })).toBe(
      'Shadmehr — Taghdir',
    );
    expect(
      formatAudioDisplayText({ performer: 'Artist', title: 'Song', caption: 'برای امشبت' }),
    ).toBe('Artist — Song\nبرای امشبت');
    expect(formatAudioDisplayText({})).toBeNull();
  });
});
