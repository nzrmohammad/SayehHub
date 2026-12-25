import { LIMITS } from '../constants/limits.js';

export type HistoryFilter =
  'all' | 'unread' | 'starred' | 'requests' | 'unanswered' | 'media' | 'pinned';

export type CallbackAction =
  | { type: 'menu' }
  | { type: 'link' }
  | { type: 'settings' }
  | { type: 'privacy' }
  | { type: 'cancel' }
  | { type: 'toggle_accept' }
  | { type: 'edit_prompt' }
  // History & search
  | { type: 'history'; filter: HistoryFilter; cursor?: string }
  | { type: 'search_prompt' }
  | { type: 'delete_all_read' }
  // Single message
  | { type: 'view'; messageId: string }
  | { type: 'reply'; messageId: string }
  | { type: 'star'; messageId: string }
  | { type: 'delete'; messageId: string }
  | { type: 'block'; aliasId: string }
  | { type: 'report'; messageId: string }
  // Multiple share links
  | { type: 'links_list' }
  | { type: 'link_new' }
  | { type: 'link_view'; linkId: string }
  | { type: 'link_toggle'; linkId: string }
  | { type: 'link_prompt'; linkId: string }
  | { type: 'link_alias'; linkId: string }
  | { type: 'link_delete'; linkId: string }
  // Moderation (block list & blocked words)
  | { type: 'blocked_list' }
  | { type: 'words_list' }
  | { type: 'word_add' }
  | { type: 'word_delete'; wordId: string }
  // Admin panel
  | { type: 'admin_menu' }
  | { type: 'admin_stats' }
  | { type: 'admin_reports' }
  | { type: 'admin_report_view'; reportId: string }
  | { type: 'admin_report_ban'; reportId: string }
  | { type: 'admin_report_dismiss'; reportId: string }
  | { type: 'admin_broadcast' }
  // Consent-based reveal request & referral
  | { type: 'reveal_ask'; messageId: string }
  | { type: 'reveal_approve'; requestId: string }
  | { type: 'reveal_decline'; requestId: string }
  | { type: 'referral' }
  | { type: 'react'; messageId: string; index: number }
  | { type: 'poll_vote'; optionId: string }
  | { type: 'consent_send'; linkId: string };

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function assertFitsTelegramLimit(data: string): string {
  const bytes = utf8ByteLength(data);
  if (bytes > LIMITS.TELEGRAM_CALLBACK_MAX_BYTES) {
    throw new RangeError(
      `callback_data exceeds Telegram 64-byte limit (${String(bytes)} bytes): ${data}`,
    );
  }
  return data;
}

function encodeHistoryFilter(filter: HistoryFilter): string {
  switch (filter) {
    case 'unread':
      return 'u';
    case 'starred':
      return 's';
    case 'requests':
      return 'r';
    case 'unanswered':
      return 'n';
    case 'media':
      return 'm';
    case 'pinned':
      return 'p';
    case 'all':
      return 'a';
  }
}

export function encodeCallback(action: CallbackAction): string {
  switch (action.type) {
    case 'menu':
      return assertFitsTelegramLimit('nav:m');
    case 'link':
      return assertFitsTelegramLimit('nav:l');
    case 'settings':
      return assertFitsTelegramLimit('nav:s');
    case 'privacy':
      return assertFitsTelegramLimit('nav:p');
    case 'cancel':
      return assertFitsTelegramLimit('nav:x');
    case 'toggle_accept':
      return assertFitsTelegramLimit('s:t');
    case 'edit_prompt':
      return assertFitsTelegramLimit('s:e');
    case 'history': {
      const code = encodeHistoryFilter(action.filter);
      return assertFitsTelegramLimit(action.cursor ? `h:${code}:${action.cursor}` : `h:${code}`);
    }
    case 'search_prompt':
      return assertFitsTelegramLimit('h:q');
    case 'delete_all_read':
      return assertFitsTelegramLimit('h:da');
    case 'view':
      return assertFitsTelegramLimit(`m:v:${action.messageId}`);
    case 'reply':
      return assertFitsTelegramLimit(`m:r:${action.messageId}`);
    case 'star':
      return assertFitsTelegramLimit(`m:st:${action.messageId}`);
    case 'delete':
      return assertFitsTelegramLimit(`m:d:${action.messageId}`);
    case 'block':
      return assertFitsTelegramLimit(`a:b:${action.aliasId}`);
    case 'report':
      return assertFitsTelegramLimit(`m:f:${action.messageId}`);
    case 'links_list':
      return assertFitsTelegramLimit('lk:l');
    case 'link_new':
      return assertFitsTelegramLimit('lk:n');
    case 'link_view':
      return assertFitsTelegramLimit(`lk:v:${action.linkId}`);
    case 'link_toggle':
      return assertFitsTelegramLimit(`lk:t:${action.linkId}`);
    case 'link_prompt':
      return assertFitsTelegramLimit(`lk:p:${action.linkId}`);
    case 'link_alias':
      return assertFitsTelegramLimit(`lk:c:${action.linkId}`);
    case 'link_delete':
      return assertFitsTelegramLimit(`lk:d:${action.linkId}`);
    case 'blocked_list':
      return assertFitsTelegramLimit('bl:l');
    case 'words_list':
      return assertFitsTelegramLimit('bw:l');
    case 'word_add':
      return assertFitsTelegramLimit('bw:n');
    case 'word_delete':
      return assertFitsTelegramLimit(`bw:d:${action.wordId}`);
    case 'admin_menu':
      return assertFitsTelegramLimit('ad:m');
    case 'admin_stats':
      return assertFitsTelegramLimit('ad:st');
    case 'admin_reports':
      return assertFitsTelegramLimit('ad:r');
    case 'admin_report_view':
      return assertFitsTelegramLimit(`ad:rv:${action.reportId}`);
    case 'admin_report_ban':
      return assertFitsTelegramLimit(`ad:rb:${action.reportId}`);
    case 'admin_report_dismiss':
      return assertFitsTelegramLimit(`ad:rd:${action.reportId}`);
    case 'admin_broadcast':
      return assertFitsTelegramLimit('ad:bc');
    case 'reveal_ask':
      return assertFitsTelegramLimit(`rv:q:${action.messageId}`);
    case 'reveal_approve':
      return assertFitsTelegramLimit(`rv:a:${action.requestId}`);
    case 'reveal_decline':
      return assertFitsTelegramLimit(`rv:d:${action.requestId}`);
    case 'referral':
      return assertFitsTelegramLimit('rf:m');
    case 'react':
      return assertFitsTelegramLimit(`m:rx:${String(action.index)}:${action.messageId}`);
    case 'poll_vote':
      return assertFitsTelegramLimit(`pl:v:${action.optionId}`);
    case 'consent_send':
      return assertFitsTelegramLimit(`cs:${action.linkId}`);
  }
}

const STATIC_CALLBACKS: Record<string, CallbackAction> = {
  'nav:m': { type: 'menu' },
  'nav:l': { type: 'link' },
  'nav:s': { type: 'settings' },
  'nav:p': { type: 'privacy' },
  'nav:x': { type: 'cancel' },
  's:t': { type: 'toggle_accept' },
  's:e': { type: 'edit_prompt' },
  'h:a': { type: 'history', filter: 'all' },
  'h:u': { type: 'history', filter: 'unread' },
  'h:s': { type: 'history', filter: 'starred' },
  'h:r': { type: 'history', filter: 'requests' },
  'h:n': { type: 'history', filter: 'unanswered' },
  'h:m': { type: 'history', filter: 'media' },
  'h:p': { type: 'history', filter: 'pinned' },
  'h:q': { type: 'search_prompt' },
  'h:da': { type: 'delete_all_read' },
  'lk:l': { type: 'links_list' },
  'lk:n': { type: 'link_new' },
  'bl:l': { type: 'blocked_list' },
  'bw:l': { type: 'words_list' },
  'bw:n': { type: 'word_add' },
  'ad:m': { type: 'admin_menu' },
  'ad:st': { type: 'admin_stats' },
  'ad:r': { type: 'admin_reports' },
  'ad:bc': { type: 'admin_broadcast' },
  'rf:m': { type: 'referral' },
};

function parsePrefixed(
  raw: string,
  prefix: string,
  build: (id: string) => CallbackAction,
): CallbackAction | null {
  if (!raw.startsWith(prefix)) return null;
  const id = raw.slice(prefix.length);
  return id.length > 0 ? build(id) : null;
}

export function decodeCallback(raw: string): CallbackAction | null {
  if (utf8ByteLength(raw) > LIMITS.TELEGRAM_CALLBACK_MAX_BYTES) {
    return null;
  }

  const staticAction = STATIC_CALLBACKS[raw];
  if (staticAction) return staticAction;

  return (
    parsePrefixed(raw, 'h:a:', (cursor) => ({ type: 'history', filter: 'all', cursor })) ??
    parsePrefixed(raw, 'h:u:', (cursor) => ({ type: 'history', filter: 'unread', cursor })) ??
    parsePrefixed(raw, 'h:s:', (cursor) => ({ type: 'history', filter: 'starred', cursor })) ??
    parsePrefixed(raw, 'h:r:', (cursor) => ({ type: 'history', filter: 'requests', cursor })) ??
    parsePrefixed(raw, 'h:n:', (cursor) => ({ type: 'history', filter: 'unanswered', cursor })) ??
    parsePrefixed(raw, 'h:m:', (cursor) => ({ type: 'history', filter: 'media', cursor })) ??
    parsePrefixed(raw, 'h:p:', (cursor) => ({ type: 'history', filter: 'pinned', cursor })) ??
    parsePrefixed(raw, 'm:v:', (messageId) => ({ type: 'view', messageId })) ??
    parsePrefixed(raw, 'm:r:', (messageId) => ({ type: 'reply', messageId })) ??
    parsePrefixed(raw, 'm:st:', (messageId) => ({ type: 'star', messageId })) ??
    parsePrefixed(raw, 'm:d:', (messageId) => ({ type: 'delete', messageId })) ??
    parsePrefixed(raw, 'a:b:', (aliasId) => ({ type: 'block', aliasId })) ??
    parsePrefixed(raw, 'm:f:', (messageId) => ({ type: 'report', messageId })) ??
    parsePrefixed(raw, 'lk:v:', (linkId) => ({ type: 'link_view', linkId })) ??
    parsePrefixed(raw, 'lk:t:', (linkId) => ({ type: 'link_toggle', linkId })) ??
    parsePrefixed(raw, 'lk:p:', (linkId) => ({ type: 'link_prompt', linkId })) ??
    parsePrefixed(raw, 'lk:c:', (linkId) => ({ type: 'link_alias', linkId })) ??
    parsePrefixed(raw, 'lk:d:', (linkId) => ({ type: 'link_delete', linkId })) ??
    parsePrefixed(raw, 'bw:d:', (wordId) => ({ type: 'word_delete', wordId })) ??
    parsePrefixed(raw, 'ad:rv:', (reportId) => ({ type: 'admin_report_view', reportId })) ??
    parsePrefixed(raw, 'ad:rb:', (reportId) => ({ type: 'admin_report_ban', reportId })) ??
    parsePrefixed(raw, 'ad:rd:', (reportId) => ({ type: 'admin_report_dismiss', reportId })) ??
    parsePrefixed(raw, 'rv:q:', (messageId) => ({ type: 'reveal_ask', messageId })) ??
    parsePrefixed(raw, 'rv:a:', (requestId) => ({ type: 'reveal_approve', requestId })) ??
    parsePrefixed(raw, 'rv:d:', (requestId) => ({ type: 'reveal_decline', requestId })) ??
    parsePrefixed(raw, 'pl:v:', (optionId) => ({ type: 'poll_vote', optionId })) ??
    parsePrefixed(raw, 'cs:', (linkId) => ({ type: 'consent_send', linkId })) ??
    parseReactionCallback(raw)
  );
}

function parseReactionCallback(raw: string): CallbackAction | null {
  if (!raw.startsWith('m:rx:')) return null;
  const rest = raw.slice(5);
  const sep = rest.indexOf(':');
  if (sep <= 0) return null;
  const index = Number(rest.slice(0, sep));
  const messageId = rest.slice(sep + 1);
  if (!Number.isInteger(index) || index < 0 || index > 3 || messageId.length === 0) {
    return null;
  }
  return { type: 'react', index, messageId };
}
