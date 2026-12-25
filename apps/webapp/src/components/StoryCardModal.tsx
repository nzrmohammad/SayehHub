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
  return lines.slice(0, 10);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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

      // Ambient gradient background
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, tpl.bgStart);
      grad.addColorStop(1, tpl.bgEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient glows
      const glow1 = ctx.createRadialGradient(
        width * 0.2,
        height * 0.22,
        60,
        width * 0.2,
        height * 0.22,
        620,
      );
      glow1.addColorStop(0, tpl.glowA);
      glow1.addColorStop(1, 'transparent');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, width, height);

      const glow2 = ctx.createRadialGradient(
        width * 0.85,
        height * 0.72,
        60,
        width * 0.85,
        height * 0.72,
        620,
      );
      glow2.addColorStop(0, tpl.glowB);
      glow2.addColorStop(1, 'transparent');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, width, height);

      // Measure content first so the middle card hugs both short and long messages tightly
      const cardX = safeArea.horizontal;
      const cardW = width - safeArea.horizontal * 2;
      const trimmedMsg = props.messageText.trim();
      const msgFontSize = trimmedMsg.length <= 28 ? 62 : trimmedMsg.length <= 90 ? 50 : 44;
      const msgLineHeight = Math.round(msgFontSize * 1.48);

      ctx.font = `700 ${String(msgFontSize)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
      const msgLines = wrapLines(ctx, trimmedMsg, cardW - 180);
      const msgBoxPadY = 58;
      const msgBoxH = Math.max(190, msgLines.length * msgLineHeight + msgBoxPadY * 2);

      const trimmedReply = props.replyText?.trim() ?? '';
      let replyLines: string[] = [];
      let replyBoxH = 0;
      if (trimmedReply) {
        ctx.font = '600 42px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
        replyLines = wrapLines(ctx, trimmedReply, cardW - 200).slice(0, 3);
        replyBoxH = Math.max(176, 92 + replyLines.length * 60 + 44);
      }

      const headerH = 128;
      const gapBetween = trimmedReply ? 36 : 0;
      const bottomPad = 64;
      const cardH = headerH + msgBoxH + gapBetween + replyBoxH + bottomPad;
      const cardY = (height - cardH) / 2 - 44;

      // Outer frosted card with refined hairline border & subtle top sheen
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 60);
      const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cardGrad.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
      cardGrad.addColorStop(1, tpl.cardBg);
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();
      ctx.restore();

      // Header pill badge
      const pillW = 360;
      const pillH = 66;
      const pillX = (width - pillW) / 2;
      const pillY = cardY + 38;
      ctx.save();
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.36)';
      ctx.stroke();
      ctx.restore();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = designTokens.colors.brand.accent;
      ctx.font = '700 32px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
      ctx.fillText('پیام جدید در سایه', width / 2, pillY + pillH / 2 + 2);

      // Received message container
      const msgBoxX = cardX + 48;
      const msgBoxY = cardY + headerH;
      const msgBoxW = cardW - 96;
      ctx.save();
      drawRoundedRect(ctx, msgBoxX, msgBoxY, msgBoxW, msgBoxH, 40);
      ctx.fillStyle = 'rgba(11, 13, 20, 0.42)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.stroke();
      ctx.restore();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = tpl.textColor;
      ctx.font = `700 ${String(msgFontSize)}px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif`;
      const msgBlockH = msgLines.length * msgLineHeight;
      const msgStartY = msgBoxY + (msgBoxH - msgBlockH) / 2 + msgLineHeight / 2;
      msgLines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, msgStartY + idx * msgLineHeight);
      });

      // Sent reply container
      if (trimmedReply) {
        const replyY = msgBoxY + msgBoxH + gapBetween;
        ctx.save();
        drawRoundedRect(ctx, msgBoxX, replyY, msgBoxW, replyBoxH, 40);
        const replyGrad = ctx.createLinearGradient(
          msgBoxX,
          replyY,
          msgBoxX + msgBoxW,
          replyY + replyBoxH,
        );
        replyGrad.addColorStop(0, 'rgba(124, 108, 255, 0.28)');
        replyGrad.addColorStop(1, 'rgba(45, 212, 191, 0.14)');
        ctx.fillStyle = replyGrad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(124, 108, 255, 0.44)';
        ctx.stroke();
        ctx.restore();

        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#c4b5fd';
        ctx.font = '700 30px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
        ctx.fillText('پاسخ من', width / 2, replyY + 48);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 42px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
        const replyContentStartY = replyY + 114;
        replyLines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, replyContentStartY + idx * 60);
        });
      }

      // Crisp larger watermark pill with explicit LTR direction so '@' always stays on the LEFT
      if (effectiveWatermark) {
        const wmText = '@SayehHubBot';
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 44px "Dastkhat Mono", ui-monospace, monospace';
        const wmW = Math.ceil(ctx.measureText(wmText).width) + 92;
        const wmH = 84;
        const wmX = (width - wmW) / 2;
        const wmY = height - safeArea.bottom + 24;

        ctx.save();
        drawRoundedRect(ctx, wmX, wmY, wmW, wmH, 999);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
        ctx.fillText(wmText, width / 2, wmY + wmH / 2 + 2);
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

        <div className="row" style={{ justifyContent: 'center' }}>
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
