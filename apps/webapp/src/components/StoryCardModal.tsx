import { designTokens, type StoryTemplateId } from '@sayeh/shared';
import { Button, Sheet, Switch } from 'glisse';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 8);
}

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

/** Converts rgba(r,g,b,a) to rgba(r,g,b,0) so Canvas2D radial gradients avoid dark Skia arcs. */
function zeroAlpha(color: string): string {
  const match = /rgba?\((\s*\d+\s*,\s*\d+\s*,\s*\d+)/i.exec(color);
  return match?.[1] ? `rgba(${match[1]}, 0)` : 'rgba(0, 0, 0, 0)';
}

function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, zeroAlpha(color));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function StoryCardModal(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messageText: string;
  replyText?: string;
  isPro?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [templateId, setTemplateId] = useState<StoryTemplateId>('obsidian');
  const [showWatermark, setShowWatermark] = useState(true);
  const effectiveWatermark = props.isPro ? showWatermark : true;

  useEffect(() => {
    if (!props.open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height, safeArea } = designTokens.storyCard;
    const tpl = designTokens.storyTemplates[templateId];
    canvas.width = width;
    canvas.height = height;

    const render = async () => {
      await document.fonts.ready;

      // Smooth base gradient
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, tpl.bgStart);
      bg.addColorStop(1, tpl.bgEnd);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Clean circular ambient glows (r0 = 0 + matching RGB at stop 1 prevents Skia arc artifacts)
      drawSoftGlow(ctx, width * 0.16, height * 0.24, 620, tpl.glowA);
      drawSoftGlow(ctx, width * 0.84, height * 0.72, 620, tpl.glowB);

      const outerX = safeArea.horizontal;
      const outerW = width - safeArea.horizontal * 2;
      const innerPadX = 48;
      const maxBubbleW = outerW - innerPadX * 2 - 44;

      // Measure incoming message bubble (aligned RIGHT)
      const trimmedMsg = props.messageText.trim();
      const msgFont = trimmedMsg.length <= 28 ? 54 : trimmedMsg.length <= 90 ? 46 : 40;
      const msgLH = Math.round(msgFont * 1.48);
      ctx.font = `700 ${String(msgFont)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
      const msgLines = wrapLines(ctx, trimmedMsg, maxBubbleW - 104);
      const longestMsg = msgLines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), 0);
      const msgBubbleW = Math.min(maxBubbleW, Math.max(300, Math.ceil(longestMsg) + 112));
      const msgBubbleH = Math.max(150, msgLines.length * msgLH + 90);

      // Measure optional reply bubble (aligned LEFT)
      const trimmedReply = props.replyText?.trim() ?? '';
      let replyLines: string[] = [];
      let replyBubbleW = 0;
      let replyBubbleH = 0;
      const replyFont = 44;
      const replyLH = Math.round(replyFont * 1.48);
      if (trimmedReply) {
        ctx.font = `600 ${String(replyFont)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
        replyLines = wrapLines(ctx, trimmedReply, maxBubbleW - 104).slice(0, 4);
        const longestReply = replyLines.reduce(
          (acc, l) => Math.max(acc, ctx.measureText(l).width),
          0,
        );
        replyBubbleW = Math.min(maxBubbleW, Math.max(300, Math.ceil(longestReply) + 112));
        replyBubbleH = Math.max(146, replyLines.length * replyLH + 88);
      }

      const headerH = 122;
      const labelGap = 42;
      const betweenGap = trimmedReply ? 58 : 0;
      const bottomPad = 60;
      const cardH =
        headerH +
        labelGap +
        msgBubbleH +
        betweenGap +
        (trimmedReply ? labelGap + replyBubbleH : 0) +
        bottomPad;
      const cardY = (height - cardH) / 2 - 44;

      // Subtle frosted outer container
      ctx.save();
      drawBubble(ctx, outerX, cardY, outerW, cardH, 60, 60, 60, 60);
      ctx.fillStyle = tpl.cardBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.stroke();
      ctx.restore();

      // Top eyebrow pill
      const pillW = 310;
      const pillH = 60;
      const pillX = (width - pillW) / 2;
      const pillY = cardY + 38;
      ctx.save();
      drawBubble(ctx, pillX, pillY, pillW, pillH, 30, 30, 30, 30);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.15)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.38)';
      ctx.stroke();
      ctx.restore();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = designTokens.colors.brand.accent;
      ctx.font = '700 30px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
      ctx.fillText('گفتگو در سایه', width / 2, pillY + pillH / 2 + 2);

      // Right-aligned incoming message bubble
      const msgLabelY = cardY + headerH + 14;
      const msgX = outerX + outerW - innerPadX - msgBubbleW;
      const msgY = cardY + headerH + labelGap;

      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = '600 28px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
      ctx.fillText('پیام دریافتی', outerX + outerW - innerPadX - 10, msgLabelY);

      ctx.save();
      drawBubble(ctx, msgX, msgY, msgBubbleW, msgBubbleH, 42, 12, 42, 42);
      ctx.fillStyle = 'rgba(13, 17, 26, 0.74)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.stroke();
      ctx.restore();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = tpl.textColor;
      ctx.font = `700 ${String(msgFont)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
      const msgBlockH = msgLines.length * msgLH;
      const msgStartY = msgY + (msgBubbleH - msgBlockH) / 2 + msgLH / 2;
      msgLines.forEach((line, idx) => {
        ctx.fillText(line, msgX + msgBubbleW / 2, msgStartY + idx * msgLH);
      });

      // Left-aligned staggered sent reply bubble
      if (trimmedReply) {
        const replyLabelY = msgY + msgBubbleH + betweenGap + 14;
        const replyX = outerX + innerPadX;
        const replyY = msgY + msgBubbleH + betweenGap + labelGap;

        ctx.direction = 'ltr';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
        ctx.font = '600 28px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
        ctx.fillText('پاسخ من', replyX + 12, replyLabelY);

        ctx.save();
        drawBubble(ctx, replyX, replyY, replyBubbleW, replyBubbleH, 42, 42, 42, 12);
        const replyGrad = ctx.createLinearGradient(
          replyX,
          replyY,
          replyX + replyBubbleW,
          replyY + replyBubbleH,
        );
        replyGrad.addColorStop(0, 'rgba(124, 108, 255, 0.82)');
        replyGrad.addColorStop(1, 'rgba(45, 212, 191, 0.62)');
        ctx.fillStyle = replyGrad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.stroke();
        ctx.restore();

        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${String(replyFont)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
        const replyBlockH = replyLines.length * replyLH;
        const replyStartY = replyY + (replyBubbleH - replyBlockH) / 2 + replyLH / 2;
        replyLines.forEach((line, idx) => {
          ctx.fillText(line, replyX + replyBubbleW / 2, replyStartY + idx * replyLH);
        });
      }

      // Crisp high-contrast watermark pill (explicit LTR so '@' always sits on the left)
      if (effectiveWatermark) {
        const wmText = '@SayehHubBot';
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 40px system-ui, -apple-system, sans-serif';
        const wmW = Math.ceil(ctx.measureText(wmText).width) + 84;
        const wmH = 78;
        const wmX = (width - wmW) / 2;
        const wmY = height - safeArea.bottom + 24;

        ctx.save();
        drawBubble(ctx, wmX, wmY, wmW, wmH, 39, 39, 39, 39);
        ctx.fillStyle = 'rgba(15, 19, 30, 0.72)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(wmText, width / 2, wmY + wmH / 2 + 1);
      }
    };

    void render();
  }, [props.open, props.messageText, props.replyText, templateId, effectiveWatermark]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `sayeh-story-${templateId}.png`;
    link.click();
  };

  return (
    <Sheet
      open={props.open}
      onOpenChange={props.onOpenChange}
      title="ساخت کارت استوری (۹:۱۶)"
      closeButton
      handle
    >
      <div className="sheet-stack">
        <div className="story-preview-wrap">
          <canvas ref={canvasRef} className="story-preview-canvas" />
        </div>

        <div className="story-tpl-grid">
          {(Object.keys(designTokens.storyTemplates) as StoryTemplateId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`filter-pill ${templateId === id ? 'filter-pill--active' : ''}`}
              onClick={() => {
                setTemplateId(id);
              }}
            >
              {designTokens.storyTemplates[id].label}
            </button>
          ))}
        </div>

        <div className="row-between">
          <div>
            <span style={{ fontSize: 13 }}>
              نمایش واترمارک <span className="handle-ltr">@SayehHubBot</span>
            </span>
            {!props.isPro ? (
              <div className="text-secondary" style={{ fontSize: 11 }}>
                حذف واترمارک فقط برای کاربران Sayeh Pro فعال است.
              </div>
            ) : null}
          </div>
          <Switch
            checked={effectiveWatermark}
            disabled={!props.isPro}
            aria-label="نمایش واترمارک"
            onCheckedChange={(checked) => {
              if (props.isPro) setShowWatermark(checked);
            }}
          />
        </div>

        <Button variant="filled" icon={<Download size={16} />} onClick={handleDownload}>
          دانلود تصویر استوری (PNG)
        </Button>
      </div>
    </Sheet>
  );
}
