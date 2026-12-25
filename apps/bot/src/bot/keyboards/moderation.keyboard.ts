import { encodeCallback, FA_MESSAGES, formatAnonymousAlias, LIMITS } from '@sayeh/shared';
import { InlineKeyboard } from 'grammy';
import type { BlockedAliasDTO, BlockedWordDTO } from '../../services/moderation.service.js';

export function buildBlockedListKeyboard(aliases: BlockedAliasDTO[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const alias of aliases) {
    kb.text(
      `${FA_MESSAGES.buttons.unblock} ${formatAnonymousAlias(alias.aliasNumber)}`,
      encodeCallback({ type: 'block', aliasId: alias.aliasId }),
    ).row();
  }
  kb.text(FA_MESSAGES.buttons.backToSettings, encodeCallback({ type: 'settings' }));
  return kb;
}

export function buildBlockedWordsKeyboard(words: BlockedWordDTO[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const word of words) {
    kb.text(`🗑 ${word.word}`, encodeCallback({ type: 'word_delete', wordId: word.id })).row();
  }
  if (words.length < LIMITS.MAX_BLOCKED_WORDS_PER_USER) {
    kb.text(FA_MESSAGES.buttons.addBlockedWord, encodeCallback({ type: 'word_add' })).row();
  }
  kb.text(FA_MESSAGES.buttons.backToSettings, encodeCallback({ type: 'settings' }));
  return kb;
}
