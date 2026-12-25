import { encodeCallback, FA_MESSAGES } from '@sayeh/shared';
import { InlineKeyboard } from 'grammy';
import { env } from '../../config/env.js';

export function buildMainMenuKeyboard(unreadCount = 0): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (env.WEBAPP_URL) {
    kb.webApp('📱 پنل شیشه‌ای (مینی‌اپ)', env.WEBAPP_URL).row();
  }
  return kb
    .text(FA_MESSAGES.buttons.myLink, encodeCallback({ type: 'links_list' }))
    .row()
    .text(
      FA_MESSAGES.buttons.history(unreadCount),
      encodeCallback({ type: 'history', filter: 'all' }),
    )
    .text(FA_MESSAGES.buttons.settings, encodeCallback({ type: 'settings' }))
    .row()
    .text(FA_MESSAGES.buttons.privacy, encodeCallback({ type: 'privacy' }));
}

export function buildBackToMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text(
    FA_MESSAGES.buttons.backToMenu,
    encodeCallback({ type: 'menu' }),
  );
}

export function buildCancelKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text(FA_MESSAGES.buttons.cancel, encodeCallback({ type: 'cancel' }));
}

export function buildSettingsKeyboard(acceptsMessages: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text(
      acceptsMessages ? FA_MESSAGES.buttons.togglePause : FA_MESSAGES.buttons.toggleResume,
      encodeCallback({ type: 'toggle_accept' }),
    )
    .row()
    .text(FA_MESSAGES.buttons.editPrompt, encodeCallback({ type: 'edit_prompt' }))
    .row()
    .text(FA_MESSAGES.buttons.blockedList, encodeCallback({ type: 'blocked_list' }))
    .text(FA_MESSAGES.buttons.blockedWords, encodeCallback({ type: 'words_list' }))
    .row()
    .text(FA_MESSAGES.buttons.backToMenu, encodeCallback({ type: 'menu' }));
}
