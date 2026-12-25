import { encodeCallback, FA_MESSAGES, LIMITS, toPersianDigits } from '@sayeh/shared';
import { InlineKeyboard } from 'grammy';
import type { ShareLinkDTO } from '../../services/link.service.js';

export function buildLinksListKeyboard(links: ShareLinkDTO[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const link of links) {
    const status = link.isActive ? '✅' : '⏸';
    const title = link.label ?? (link.isDefault ? 'لینک اصلی' : link.code);
    kb.text(
      `${status} ${title} (👁 ${toPersianDigits(link.clickCount)})`,
      encodeCallback({ type: 'link_view', linkId: link.id }),
    ).row();
  }

  if (links.length < LIMITS.MAX_LINKS_PER_USER) {
    kb.text(FA_MESSAGES.buttons.newLink, encodeCallback({ type: 'link_new' })).row();
  }

  kb.text(FA_MESSAGES.buttons.backToMenu, encodeCallback({ type: 'menu' }));
  return kb;
}

export function buildLinkDetailKeyboard(link: ShareLinkDTO): InlineKeyboard {
  const kb = new InlineKeyboard()
    .text(
      FA_MESSAGES.buttons.editLinkPrompt,
      encodeCallback({ type: 'link_prompt', linkId: link.id }),
    )
    .text(
      FA_MESSAGES.buttons.editLinkAlias,
      encodeCallback({ type: 'link_alias', linkId: link.id }),
    )
    .row()
    .text(
      link.isActive ? FA_MESSAGES.buttons.toggleLinkOff : FA_MESSAGES.buttons.toggleLinkOn,
      encodeCallback({ type: 'link_toggle', linkId: link.id }),
    );

  if (!link.isDefault) {
    kb.text(
      FA_MESSAGES.buttons.deleteLink,
      encodeCallback({ type: 'link_delete', linkId: link.id }),
    );
  }

  kb.row().text(FA_MESSAGES.buttons.backToLinks, encodeCallback({ type: 'links_list' }));
  return kb;
}
