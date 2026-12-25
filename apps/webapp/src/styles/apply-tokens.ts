import { designTokens, type AccentThemeId } from '@sayeh/shared';

/**
 * Injects SayehHub design tokens from @sayeh/shared onto :root so CSS stays
 * synchronized with the single source of truth in tokens.ts.
 */
export function applyDesignTokens(accentId: AccentThemeId = 'violet'): void {
  const root = document.documentElement;
  const { colors, spacing, radii } = designTokens;
  const accent = designTokens.accentThemes[accentId];

  root.style.setProperty('--sayeh-bg-base', colors.bg.base);
  root.style.setProperty('--sayeh-bg-surface', colors.bg.surface);
  root.style.setProperty('--sayeh-bg-surface-solid', colors.bg.surfaceSolid);
  root.style.setProperty('--sayeh-bg-elevated', colors.bg.elevated);
  root.style.setProperty('--sayeh-border-subtle', colors.border.subtle);
  root.style.setProperty('--sayeh-border-glass', colors.border.glass);
  root.style.setProperty('--sayeh-text-primary', colors.text.primary);
  root.style.setProperty('--sayeh-text-secondary', colors.text.secondary);
  root.style.setProperty('--sayeh-text-muted', colors.text.muted);
  root.style.setProperty('--sayeh-brand-primary', accent.primary);
  root.style.setProperty('--sayeh-brand-primary-hover', accent.primaryHover);
  root.style.setProperty('--sayeh-brand-accent', accent.accent);
  root.style.setProperty('--sayeh-glow-a', accent.glowA);
  root.style.setProperty('--sayeh-glow-b', accent.glowB);
  root.style.setProperty('--sayeh-status-success', colors.status.success);
  root.style.setProperty('--sayeh-status-warning', colors.status.warning);
  root.style.setProperty('--sayeh-status-danger', colors.status.danger);

  root.style.setProperty('--sayeh-space-1', `${String(spacing[1])}px`);
  root.style.setProperty('--sayeh-space-2', `${String(spacing[2])}px`);
  root.style.setProperty('--sayeh-space-3', `${String(spacing[3])}px`);
  root.style.setProperty('--sayeh-space-4', `${String(spacing[4])}px`);
  root.style.setProperty('--sayeh-space-6', `${String(spacing[6])}px`);

  root.style.setProperty('--sayeh-radius-sm', `${String(radii.sm)}px`);
  root.style.setProperty('--sayeh-radius-md', `${String(radii.md)}px`);
  root.style.setProperty('--sayeh-radius-lg', `${String(radii.lg)}px`);
  root.style.setProperty('--sayeh-radius-xl', `${String(radii.xl)}px`);
  root.style.setProperty('--sayeh-radius-pill', `${String(radii.pill)}px`);
}
