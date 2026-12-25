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

      // Frosted glass card
      const cardX = safeArea.horizontal;
      const cardW = width - safeArea.horizontal * 2;
      const cardH = props.replyText ? 820 : 620;
      const cardY = (height - cardH) / 2 - 40;

      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 56);
      ctx.fillStyle = tpl.cardBg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.stroke();
      ctx.restore();

      // Badge header
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = designTokens.colors.brand.accent;
      ctx.font = '700 38px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
      ctx.fillText('پیام جدید در سایه', width / 2, cardY + 96);

      // Message text
      ctx.fillStyle = tpl.textColor;
      ctx.font = '600 48px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
      const lines = wrapLines(ctx, props.messageText, cardW - 140);
      const startY = cardY + 210;
      lines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, startY + idx * 72);
      });

      // Optional answer box
      if (props.replyText?.trim()) {
        const replyY = cardY + cardH - 220;
        drawRoundedRect(ctx, cardX + 56, replyY, cardW - 112, 160, 34);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.fillStyle = designTokens.colors.text.primary;
        ctx.font = '500 40px "Dastkhat FaNum", Dastkhat, Tahoma, sans-serif';
        const replyLines = wrapLines(ctx, `پاسخ: ${props.replyText.trim()}`, cardW - 180).slice(
          0,
          2,
        );
        replyLines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, replyY + 66 + idx * 54);
        });
      }

      if (effectiveWatermark) {
        ctx.fillStyle = designTokens.colors.text.muted;
        ctx.font = '600 34px "Dastkhat Mono", monospace';
        ctx.fillText('@SayehHubBot', width / 2, height - safeArea.bottom + 80);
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
      <div className="stack" style={{ padding: 16 }}>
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
