import { createDeckTheme, resolveAccent, resolveTint } from './deck-theme.js';
import type {
  AccentKey,
  ArchitectureDiagramSlide,
  DeckDefinition,
  DeckTheme,
  FeatureCardsSlide,
  HeroSlide,
  HtmlRenderOptions,
  ImageShowcaseSlide,
  MathProofSlide,
  MetricsDashboardSlide,
  SlideContent,
  SlideLayoutKind,
  TableSummarySlide,
  TwoColumnComparisonSlide,
} from './types.js';

const FONT_SANS_STACK = "'Inter', 'Segoe UI', system-ui, sans-serif";
const FONT_MONO_STACK = "'JetBrains Mono', 'Consolas', monospace";

const toCssHex = (hex: string): string => (hex.startsWith('#') ? hex : `#${hex}`);

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace(/^#/, '');
  if (clean.length !== 6) {
    return `rgba(56, 189, 248, ${alpha})`;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(56, 189, 248, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeHtmlWithBreaks = (value: string): string =>
  escapeHtml(value).replace(/\r?\n/g, '<br>');

const escapeHtmlAttr = (value: string): string =>
  escapeHtml(value.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim());

const resolveAssetSrc = (assetsRelativePrefix: string, assetPath: string): string => {
  const trimmedPath = assetPath.trim();
  if (/^(https?:|data:|\/)/i.test(trimmedPath)) {
    return trimmedPath;
  }
  const cleanPrefix = assetsRelativePrefix.trim().replace(/\/+$/, '');
  const cleanFile = trimmedPath.replace(/^(?:(?:\.\.\/)*assets\/|\.\/)/, '');
  return cleanPrefix.length > 0 ? `${cleanPrefix}/${cleanFile}` : cleanFile;
};

const resolveAccentPair = (
  theme: DeckTheme,
  key?: AccentKey,
): { readonly color: string; readonly tint: string } => ({
  color: resolveAccent(theme, key),
  tint: resolveTint(theme, key),
});

const renderSlideHeader = (slide: SlideContent, theme: DeckTheme): string => {
  const { color } = resolveAccentPair(theme, slide.accent);
  const cssColor = toCssHex(color);
  return [
    '<header class="slide-header">',
    `  <div class="slide-category" style="color: ${cssColor};">${escapeHtml(slide.category)}</div>`,
    `  <h2 class="slide-heading">${escapeHtml(slide.title)}</h2>`,
    '</header>',
  ].join('\n');
};

const renderHeroSlide = (
  slide: HeroSlide,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
): string => {
  const { color, tint } = resolveAccentPair(theme, slide.accent);
  const cssColor = toCssHex(color);
  const cssTint = toCssHex(tint);
  const heroSrc = resolveAssetSrc(opts.assetsRelativePrefix, slide.heroImagePath);

  const badgesHtml = slide.badges
    .map((badge) => {
      const badgeAccent = resolveAccentPair(theme, badge.accent ?? slide.accent);
      const badgeColor = toCssHex(badgeAccent.color);
      return [
        `<div class="hero-badge-card" style="border-color: ${hexToRgba(badgeAccent.color, 0.35)};">`,
        `  <span class="hero-badge-label" style="color: ${badgeColor};">${escapeHtml(badge.label)}</span>`,
        `  <span class="hero-badge-value">${escapeHtml(badge.value)}</span>`,
        '</div>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<div class="hero-layout">',
    '  <div class="hero-copy">',
    `    <div class="pill-badge" style="color: ${cssColor}; background: ${hexToRgba(cssTint, 0.65)}; border-color: ${hexToRgba(color, 0.45)};">`,
    `      <span class="pill-dot" style="background: ${cssColor};"></span>`,
    `      <span>${escapeHtml(slide.badge)}</span>`,
    '    </div>',
    `    <h1 class="slide-title">${escapeHtmlWithBreaks(slide.headline)}</h1>`,
    `    <p class="slide-subtitle">${escapeHtmlWithBreaks(slide.subtitle)}</p>`,
    `    <div class="hero-badges-grid">${badgesHtml}</div>`,
    '  </div>',
    '  <div class="hero-visual">',
    `    <div class="media-frame hero-frame" style="border-color: ${hexToRgba(color, 0.35)}; box-shadow: 0 20px 50px -15px ${hexToRgba(color, 0.28)};">`,
    `      <img class="hero-image" src="${escapeHtml(heroSrc)}" alt="${escapeHtmlAttr(slide.title)}" />`,
    '    </div>',
    '  </div>',
    '</div>',
  ].join('\n');
};

const renderComparisonColumn = (
  column: TwoColumnComparisonSlide['left'],
  theme: DeckTheme,
): string => {
  const { color, tint } = resolveAccentPair(theme, column.tone);
  const cssColor = toCssHex(color);
  const bulletsHtml = column.bullets
    .map(
      (bullet) =>
        `<li class="comparison-item"><span class="bullet-marker" style="background: ${cssColor};"></span><span>${escapeHtmlWithBreaks(bullet)}</span></li>`,
    )
    .join('\n');

  const footerHtml = column.footerNote
    ? `<div class="comparison-footer" style="border-color: ${hexToRgba(color, 0.25)}; color: ${cssColor};">${escapeHtml(column.footerNote)}</div>`
    : '';

  return [
    `<article class="panel-card comparison-card" style="border-color: ${hexToRgba(color, 0.4)}; background: linear-gradient(180deg, ${hexToRgba(tint, 0.22)} 0%, rgba(17, 24, 39, 0.92) 100%);">`,
    '  <div class="comparison-card-head">',
    `    <span class="status-dot" style="background: ${cssColor}; box-shadow: 0 0 10px ${hexToRgba(color, 0.7)};"></span>`,
    `    <h3 class="card-heading" style="color: ${cssColor};">${escapeHtml(column.heading)}</h3>`,
    '  </div>',
    `  <ul class="comparison-list">${bulletsHtml}</ul>`,
    footerHtml,
    '</article>',
  ].join('\n');
};

const renderTwoColumnComparisonSlide = (
  slide: TwoColumnComparisonSlide,
  theme: DeckTheme,
): string =>
  [
    renderSlideHeader(slide, theme),
    '<div class="grid-2 stretch-grid">',
    renderComparisonColumn(slide.left, theme),
    renderComparisonColumn(slide.right, theme),
    '</div>',
  ].join('\n');

const renderImageShowcaseSlide = (
  slide: ImageShowcaseSlide,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
): string => {
  const { color } = resolveAccentPair(theme, slide.accent);
  const imgSrc = resolveAssetSrc(opts.assetsRelativePrefix, slide.imagePath);

  const mediaHtml = [
    '<figure class="showcase-media">',
    `  <div class="media-frame" style="border-color: ${hexToRgba(color, 0.35)};">`,
    `    <img src="${escapeHtml(imgSrc)}" alt="${escapeHtmlAttr(slide.caption || slide.title)}" />`,
    '  </div>',
    `  <figcaption class="slide-caption">${escapeHtml(slide.caption)}</figcaption>`,
    '</figure>',
  ].join('\n');

  const calloutsHtml = slide.callouts
    .map((item) => {
      const itemAccent = resolveAccentPair(theme, item.accent ?? slide.accent);
      const cssItemColor = toCssHex(itemAccent.color);
      const cssItemTint = toCssHex(itemAccent.tint);
      return [
        `<article class="panel-card callout-card" style="border-left: 3px solid ${cssItemColor};">`,
        `  <span class="tag-pill" style="color: ${cssItemColor}; background: ${hexToRgba(cssItemTint, 0.7)}; border-color: ${hexToRgba(itemAccent.color, 0.4)};">${escapeHtml(item.tag)}</span>`,
        `  <h3 class="card-heading">${escapeHtml(item.heading)}</h3>`,
        `  <p class="card-body">${escapeHtmlWithBreaks(item.body)}</p>`,
        '</article>',
      ].join('\n');
    })
    .join('\n');

  const calloutsColumn = `<div class="callouts-stack">${calloutsHtml}</div>`;
  const splitOrder =
    slide.imageSide === 'left'
      ? `${mediaHtml}\n${calloutsColumn}`
      : `${calloutsColumn}\n${mediaHtml}`;

  return [
    renderSlideHeader(slide, theme),
    `<div class="split-layout showcase-split">${splitOrder}</div>`,
  ].join('\n');
};

const renderArchitectureDiagramSlide = (
  slide: ArchitectureDiagramSlide,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
): string => {
  const { color } = resolveAccentPair(theme, slide.accent);
  const diagramSrc = resolveAssetSrc(opts.assetsRelativePrefix, slide.diagramPngPath);

  const highlightsHtml = slide.highlights
    .map((highlight) => {
      const hAccent = resolveAccentPair(theme, highlight.accent ?? slide.accent);
      const cssHColor = toCssHex(hAccent.color);
      return [
        `<div class="highlight-chip" style="border-color: ${hexToRgba(hAccent.color, 0.35)};">`,
        `  <span class="highlight-label" style="color: ${cssHColor};">${escapeHtml(highlight.label)}</span>`,
        `  <span class="highlight-detail">${escapeHtml(highlight.detail)}</span>`,
        '</div>',
      ].join('\n');
    })
    .join('\n');

  return [
    renderSlideHeader(slide, theme),
    '<div class="diagram-layout">',
    `  <figure class="diagram-figure" style="border-color: ${hexToRgba(color, 0.35)};">`,
    `    <img class="diagram-image" src="${escapeHtml(diagramSrc)}" alt="${escapeHtmlAttr(slide.caption || slide.title)}" />`,
    `    <figcaption class="slide-caption">${escapeHtml(slide.caption)}</figcaption>`,
    '  </figure>',
    `  <div class="highlights-strip">${highlightsHtml}</div>`,
    '</div>',
  ].join('\n');
};

const renderFeatureCardsSlide = (slide: FeatureCardsSlide, theme: DeckTheme): string => {
  const cardsHtml = slide.cards
    .map((card) => {
      const cAccent = resolveAccentPair(theme, card.accent ?? slide.accent);
      const cssCColor = toCssHex(cAccent.color);
      const cssCTint = toCssHex(cAccent.tint);
      const metaHtml = card.meta
        ? `<div class="card-meta" style="color: ${cssCColor};">${escapeHtml(card.meta)}</div>`
        : '';

      return [
        `<article class="panel-card feature-card" style="border-top: 3px solid ${cssCColor};">`,
        `  <span class="tag-pill" style="color: ${cssCColor}; background: ${hexToRgba(cssCTint, 0.7)}; border-color: ${hexToRgba(cAccent.color, 0.4)};">${escapeHtml(card.tag)}</span>`,
        `  <h3 class="card-heading">${escapeHtml(card.title)}</h3>`,
        `  <p class="card-body">${escapeHtmlWithBreaks(card.body)}</p>`,
        metaHtml,
        '</article>',
      ].join('\n');
    })
    .join('\n');

  return [
    renderSlideHeader(slide, theme),
    `<div class="cards-grid cols-${slide.columns}">${cardsHtml}</div>`,
  ].join('\n');
};

const renderMetricsDashboardSlide = (
  slide: MetricsDashboardSlide,
  theme: DeckTheme,
): string => {
  const { color, tint } = resolveAccentPair(theme, slide.accent);
  const cssColor = toCssHex(color);
  const cssTint = toCssHex(tint);

  const metricsHtml = slide.metrics
    .map((metric) => {
      const mAccent = resolveAccentPair(theme, metric.accent ?? slide.accent);
      const cssMColor = toCssHex(mAccent.color);
      return [
        `<article class="panel-card metric-card" style="border-color: ${hexToRgba(mAccent.color, 0.38)};">`,
        `  <div class="metric-label">${escapeHtml(metric.label)}</div>`,
        `  <div class="metric-value" style="color: ${cssMColor};">${escapeHtml(metric.value)}</div>`,
        `  <div class="metric-sublabel">${escapeHtml(metric.sublabel)}</div>`,
        '</article>',
      ].join('\n');
    })
    .join('\n');

  return [
    renderSlideHeader(slide, theme),
    '<div class="dashboard-layout">',
    `  <div class="metrics-grid">${metricsHtml}</div>`,
    `  <div class="summary-banner" style="border-left: 4px solid ${cssColor}; background: linear-gradient(90deg, ${hexToRgba(cssTint, 0.45)} 0%, rgba(17, 24, 39, 0.92) 100%);">`,
    `    <h3 class="card-heading" style="color: ${cssColor};">${escapeHtml(slide.summaryHeading)}</h3>`,
    `    <p class="card-body">${escapeHtmlWithBreaks(slide.summaryBody)}</p>`,
    '  </div>',
    '</div>',
  ].join('\n');
};

const renderTableSummarySlide = (slide: TableSummarySlide, theme: DeckTheme): string => {
  const { color, tint } = resolveAccentPair(theme, slide.accent);
  const cssColor = toCssHex(color);
  const cssTint = toCssHex(tint);

  const headCells = slide.headers
    .map((header) => `<th scope="col">${escapeHtml(header)}</th>`)
    .join('');

  const bodyRows = slide.rows
    .map((row) => {
      const cells = row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('');
      return `<tr>${cells}</tr>`;
    })
    .join('\n');

  const bannerHtml =
    slide.bannerHeading || slide.bannerBody
      ? [
          `<div class="summary-banner" style="border-left: 4px solid ${cssColor}; background: linear-gradient(90deg, ${hexToRgba(cssTint, 0.4)} 0%, rgba(17, 24, 39, 0.92) 100%);">`,
          slide.bannerHeading
            ? `  <h3 class="card-heading" style="color: ${cssColor};">${escapeHtml(slide.bannerHeading)}</h3>`
            : '',
          slide.bannerBody ? `  <p class="card-body">${escapeHtmlWithBreaks(slide.bannerBody)}</p>` : '',
          '</div>',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  return [
    renderSlideHeader(slide, theme),
    '<div class="table-layout">',
    '  <div class="table-wrap">',
    '    <table class="data-table">',
    `      <thead><tr>${headCells}</tr></thead>`,
    `      <tbody>${bodyRows}</tbody>`,
    '    </table>',
    '  </div>',
    bannerHtml,
    '</div>',
  ].join('\n');
};

const renderMathProofSlide = (slide: MathProofSlide, theme: DeckTheme): string => {
  const { color, tint } = resolveAccentPair(theme, slide.accent);
  const cssColor = toCssHex(color);
  const cssTint = toCssHex(tint);

  const formulaHtml = slide.formulaLines
    .map((line) => `<div class="formula-line">${escapeHtml(line)}</div>`)
    .join('\n');

  const pointsHtml = slide.points
    .map(
      (point) =>
        `<li class="proof-point"><span class="bullet-marker" style="background: ${cssColor};"></span><span>${escapeHtmlWithBreaks(point)}</span></li>`,
    )
    .join('\n');

  const verificationHtml = slide.verificationNote
    ? `<div class="verification-box" style="border-color: ${hexToRgba(color, 0.4)}; background: ${hexToRgba(cssTint, 0.4)}; color: ${cssColor};">${escapeHtml(slide.verificationNote)}</div>`
    : '';

  return [
    renderSlideHeader(slide, theme),
    '<div class="split-layout proof-layout">',
    `  <div class="code-block formula-panel" style="border-color: ${hexToRgba(color, 0.45)};">`,
    '    <div class="formula-header">FORMAL SPECIFICATION</div>',
    `    <div class="formula-lines">${formulaHtml}</div>`,
    '  </div>',
    '  <div class="panel-card proof-explanation">',
    `    <h3 class="card-heading" style="color: ${cssColor};">${escapeHtml(slide.explanationTitle)}</h3>`,
    `    <ul class="proof-list">${pointsHtml}</ul>`,
    verificationHtml,
    '  </div>',
    '</div>',
  ].join('\n');
};

type StrategyRenderer<K extends SlideLayoutKind> = (
  slide: Extract<SlideContent, { readonly kind: K }>,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
) => string;

type SlideStrategyMap = {
  readonly [K in SlideLayoutKind]: StrategyRenderer<K>;
};

const SLIDE_STRATEGY_MAP: SlideStrategyMap = {
  Hero: renderHeroSlide,
  TwoColumnComparison: renderTwoColumnComparisonSlide,
  ImageShowcase: renderImageShowcaseSlide,
  ArchitectureDiagram: renderArchitectureDiagramSlide,
  FeatureCards: renderFeatureCardsSlide,
  MetricsDashboard: renderMetricsDashboardSlide,
  TableSummary: renderTableSummarySlide,
  MathProof: renderMathProofSlide,
};

const renderSlideInnerHtml = (
  slide: SlideContent,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
): string => {
  const renderer = SLIDE_STRATEGY_MAP[slide.kind] as (
    currentSlide: SlideContent,
    currentTheme: DeckTheme,
    currentOpts: HtmlRenderOptions,
  ) => string;
  return renderer(slide, theme, opts);
};

const formatSlideCounter = (indexZeroBased: number, total: number): string => {
  const padWidth = Math.max(2, String(total).length);
  const current = String(indexZeroBased + 1).padStart(padWidth, '0');
  const maxStr = String(total).padStart(padWidth, '0');
  return `${current} / ${maxStr}`;
};

const buildDeckCss = (theme: DeckTheme): string => {
  const bgDark = toCssHex(theme.palette.bgDark);
  const bgPanel = toCssHex(theme.palette.bgPanel);
  const bgCard = toCssHex(theme.palette.bgCard);
  const borderSubtle = toCssHex(theme.palette.borderSubtle);
  const textPrimary = toCssHex(theme.palette.textPrimary);
  const textSecondary = toCssHex(theme.palette.textSecondary);
  const textMuted = toCssHex(theme.palette.textMuted);
  const accent = toCssHex(theme.palette.accent);
  const cyan = toCssHex(theme.palette.accents.cyan);
  const emerald = toCssHex(theme.palette.accents.emerald);
  const purple = toCssHex(theme.palette.accents.purple);

  return `
:root {
  --bg-primary: ${bgDark};
  --bg-panel: ${bgPanel};
  --bg-card: ${bgCard};
  --border-subtle: ${borderSubtle};
  --text-primary: ${textPrimary};
  --text-secondary: ${textSecondary};
  --text-muted: ${textMuted};
  --accent: ${accent};
  --font-heading: ${FONT_SANS_STACK};
  --font-body: ${FONT_SANS_STACK};
  --font-mono: ${FONT_MONO_STACK};
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  font-size: 16px;
  scroll-behavior: smooth;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

body {
  overflow: hidden;
  overflow-x: hidden;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-body);
  line-height: 1.5;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
}

.progress-track {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: rgba(30, 41, 59, 0.9);
  z-index: 120;
}

.progress-bar {
  position: fixed;
  top: 0;
  left: 0;
  height: 3px;
  background: linear-gradient(90deg, ${cyan}, ${emerald}, ${purple});
  transition: width 0.3s var(--ease-out-expo);
  z-index: 121;
}

.deck-header {
  position: fixed;
  top: 0.65rem;
  left: clamp(0.75rem, 2.5vw, 2rem);
  right: clamp(0.75rem, 2.5vw, 2rem);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  z-index: 90;
  pointer-events: none;
}

.header-left, .header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  pointer-events: auto;
}

.deck-badge {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  background: rgba(17, 24, 39, 0.9);
  border: 1px solid ${hexToRgba(theme.palette.accent, 0.45)};
  color: var(--accent);
  white-space: nowrap;
}

.deck-port-badge {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--text-muted);
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(51, 65, 85, 0.7);
  padding: 0.28rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.slide-counter {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent);
  background: rgba(17, 24, 39, 0.92);
  border: 1px solid ${hexToRgba(theme.palette.accent, 0.4)};
  padding: 0.28rem 0.6rem;
  border-radius: 6px;
  white-space: nowrap;
}

.ctrl-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-secondary);
  background: rgba(30, 41, 59, 0.88);
  border: 1px solid rgba(71, 85, 105, 0.7);
  border-radius: 6px;
  padding: 0.3rem 0.65rem;
  cursor: pointer;
  text-decoration: none;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  white-space: nowrap;
}

.ctrl-btn:hover,
.ctrl-btn:focus-visible {
  background: rgba(51, 65, 85, 0.95);
  border-color: var(--accent);
  color: var(--text-primary);
  outline: none;
}

.ctrl-btn.is-active {
  background: ${hexToRgba(theme.palette.accent, 0.2)};
  border-color: var(--accent);
  color: var(--accent);
}

.deck-stage {
  position: relative;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

/* ============================================
   SLIDE VIEWPORT ENFORCEMENT
   Every slide fills exactly one viewport.
   ============================================ */
.slide {
  position: absolute;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: clamp(3.3rem, 6.8vh, 4.25rem) clamp(1.25rem, 3.8vw, 3.5rem);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(10px) scale(0.99);
  transition: opacity 0.35s var(--ease-out-expo), transform 0.35s var(--ease-out-expo), visibility 0.35s;
}

.slide.active {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: none;
  z-index: 10;
}

.slide-content {
  width: 100%;
  max-width: min(92vw, 1200px);
  max-height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: clamp(0.65rem, 1.4vh, 1.15rem);
}

.slide-header {
  border-bottom: 1px solid rgba(51, 65, 85, 0.7);
  padding-bottom: clamp(0.4rem, 1vh, 0.7rem);
  flex-shrink: 0;
}

.slide-category {
  font-family: var(--font-mono);
  font-size: clamp(0.68rem, 1vw, 0.82rem);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 0.2rem;
}

.slide-heading {
  font-family: var(--font-heading);
  font-size: clamp(1.25rem, 2.5vw, 1.95rem);
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}

.slide-title {
  font-family: var(--font-heading);
  font-size: clamp(1.65rem, 3.5vw, 2.95rem);
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.025em;
  color: var(--text-primary);
  margin-bottom: clamp(0.45rem, 1.2vh, 0.85rem);
}

.slide-subtitle {
  font-size: clamp(0.9rem, 1.55vw, 1.18rem);
  font-weight: 400;
  color: var(--text-secondary);
  line-height: 1.45;
  margin-bottom: clamp(0.65rem, 1.5vh, 1.15rem);
}

.slide-body {
  font-size: clamp(0.85rem, 1.35vw, 1.02rem);
  line-height: 1.55;
  color: var(--text-primary);
}

.slide-caption {
  font-size: clamp(0.72rem, 1.1vw, 0.86rem);
  color: var(--text-muted);
  text-align: center;
  margin-top: 0.45rem;
}

/* ============================================
   IMAGE CONSTRAINTS
   ============================================ */
.slide img,
.slide video {
  max-width: 100%;
  max-height: min(50vh, 400px);
  object-fit: contain;
  border-radius: 6px;
  display: block;
}

.slide img.hero-image,
.slide img.diagram-image {
  max-height: min(55vh, 420px);
}

.media-frame {
  background: rgba(17, 24, 39, 0.9);
  border: 1px solid rgba(51, 65, 85, 0.85);
  border-radius: 12px;
  padding: clamp(0.4rem, 0.9vw, 0.75rem);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

/* ============================================
   GRID & STRATEGY LAYOUTS
   ============================================ */
.hero-layout {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: clamp(1.25rem, 3vw, 2.5rem);
  align-items: center;
  width: 100%;
}

.hero-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.pill-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-family: var(--font-mono);
  font-size: clamp(0.68rem, 0.95vw, 0.78rem);
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  border: 1px solid;
  margin-bottom: clamp(0.6rem, 1.3vh, 0.95rem);
}

.pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.hero-badges-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(0.5rem, 1vw, 0.8rem);
  width: 100%;
}

.hero-badge-card {
  background: rgba(17, 24, 39, 0.88);
  border: 1px solid rgba(51, 65, 85, 0.8);
  border-radius: 10px;
  padding: clamp(0.5rem, 1vh, 0.75rem) clamp(0.65rem, 1.2vw, 0.9rem);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.hero-badge-label {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.hero-badge-value {
  font-size: clamp(0.8rem, 1.15vw, 0.94rem);
  font-weight: 700;
  color: var(--text-primary);
}

.hero-visual {
  display: flex;
  align-items: center;
  justify-content: center;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(0.85rem, 1.8vw, 1.5rem);
  width: 100%;
}

.stretch-grid {
  align-items: stretch;
}

.split-layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: clamp(1rem, 2.2vw, 2rem);
  width: 100%;
  align-items: center;
}

.split-layout.asymmetric {
  grid-template-columns: 3fr 2fr;
}

.panel-card {
  background: rgba(17, 24, 39, 0.88);
  border: 1px solid rgba(51, 65, 85, 0.75);
  border-radius: 12px;
  padding: clamp(0.75rem, 1.4vw, 1.2rem);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.card-heading {
  font-size: clamp(0.95rem, 1.4vw, 1.12rem);
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
}

.card-body {
  font-size: clamp(0.78rem, 1.15vw, 0.92rem);
  color: var(--text-secondary);
  line-height: 1.48;
}

.card-meta {
  margin-top: auto;
  padding-top: 0.45rem;
  border-top: 1px solid rgba(51, 65, 85, 0.55);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 600;
}

.tag-pill {
  display: inline-block;
  width: fit-content;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.18rem 0.5rem;
  border-radius: 5px;
  border: 1px solid;
}

.comparison-card-head {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.25rem;
}

.status-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.comparison-list,
.proof-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: clamp(0.4rem, 0.85vh, 0.65rem);
}

.comparison-item,
.proof-point {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-size: clamp(0.78rem, 1.18vw, 0.93rem);
  line-height: 1.42;
  color: var(--text-secondary);
}

.bullet-marker {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-top: 0.46em;
  flex-shrink: 0;
}

.comparison-footer {
  margin-top: auto;
  padding-top: 0.55rem;
  border-top: 1px solid;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 600;
}

.showcase-media {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.callouts-stack {
  display: flex;
  flex-direction: column;
  gap: clamp(0.55rem, 1.1vh, 0.85rem);
}

.callout-card {
  gap: 0.35rem;
}

.diagram-layout {
  display: flex;
  flex-direction: column;
  gap: clamp(0.55rem, 1.1vh, 0.85rem);
  width: 100%;
  min-height: 0;
}

.diagram-figure {
  background: rgba(17, 24, 39, 0.9);
  border: 1px solid rgba(51, 65, 85, 0.85);
  border-radius: 12px;
  padding: clamp(0.45rem, 0.9vw, 0.75rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.highlights-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: clamp(0.5rem, 1vw, 0.85rem);
  width: 100%;
}

.highlight-chip {
  background: rgba(17, 24, 39, 0.88);
  border: 1px solid rgba(51, 65, 85, 0.8);
  border-radius: 9px;
  padding: 0.5rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.highlight-label {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.highlight-detail {
  font-size: clamp(0.74rem, 1.05vw, 0.84rem);
  color: var(--text-secondary);
  line-height: 1.35;
}

.cards-grid {
  display: grid;
  gap: clamp(0.65rem, 1.3vw, 1.1rem);
  width: 100%;
}

.cards-grid.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.cards-grid.cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.cards-grid.cols-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.dashboard-layout,
.table-layout {
  display: flex;
  flex-direction: column;
  gap: clamp(0.65rem, 1.3vh, 1rem);
  width: 100%;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: clamp(0.65rem, 1.3vw, 1.1rem);
  width: 100%;
}

.metric-card {
  gap: 0.25rem;
}

.metric-label {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}

.metric-value {
  font-family: var(--font-mono);
  font-size: clamp(1.35rem, 2.5vw, 2.15rem);
  font-weight: 800;
  line-height: 1.1;
}

.metric-sublabel {
  font-size: clamp(0.74rem, 1.05vw, 0.85rem);
  color: var(--text-secondary);
}

.summary-banner {
  border: 1px solid rgba(51, 65, 85, 0.8);
  border-radius: 10px;
  padding: clamp(0.65rem, 1.2vw, 1rem);
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
  border-radius: 12px;
  border: 1px solid rgba(51, 65, 85, 0.85);
  background: rgba(17, 24, 39, 0.9);
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: clamp(0.76rem, 1.12vw, 0.88rem);
}

.data-table th {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--accent);
  background: rgba(30, 41, 59, 0.95);
  padding: clamp(0.5rem, 0.9vh, 0.7rem) clamp(0.6rem, 1.1vw, 0.9rem);
  border-bottom: 1px solid rgba(51, 65, 85, 0.9);
}

.data-table td {
  padding: clamp(0.42rem, 0.85vh, 0.65rem) clamp(0.6rem, 1.1vw, 0.9rem);
  border-bottom: 1px solid rgba(51, 65, 85, 0.5);
  color: var(--text-secondary);
  line-height: 1.38;
}

.data-table tbody tr:last-child td {
  border-bottom: none;
}

.data-table tbody tr:nth-child(even) {
  background: rgba(30, 41, 59, 0.35);
}

.code-block {
  background: #141926;
  border: 1px solid rgba(51, 65, 85, 0.85);
  border-radius: 12px;
  padding: clamp(0.75rem, 1.5vw, 1.25rem);
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: clamp(0.74rem, 1.2vw, 0.92rem);
  line-height: 1.55;
  max-height: min(44vh, 360px);
  overflow-y: auto;
}

.formula-panel {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.formula-header {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  border-bottom: 1px solid rgba(51, 65, 85, 0.7);
  padding-bottom: 0.35rem;
}

.formula-lines {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.formula-line {
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.verification-box {
  margin-top: auto;
  padding: 0.55rem 0.75rem;
  border: 1px solid;
  border-radius: 8px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
}

/* ============================================
   BOTTOM NAVIGATION & SPEAKER NOTES
   ============================================ */
.deck-nav {
  position: fixed;
  bottom: 0.65rem;
  left: clamp(0.75rem, 2.5vw, 2rem);
  right: clamp(0.75rem, 2.5vw, 2rem);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  z-index: 90;
  pointer-events: none;
}

.nav-controls,
.nav-dots {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  pointer-events: auto;
}

.nav-dots {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(51, 65, 85, 0.75);
  border-radius: 999px;
  padding: 0.32rem 0.65rem;
}

.nav-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.5);
  border: none;
  cursor: pointer;
  transition: transform 0.25s ease, background-color 0.25s ease;
  padding: 0;
}

.nav-dot:hover {
  background: var(--text-secondary);
}

.nav-dot.active {
  background: var(--accent);
  transform: scale(1.35);
}

.slide-hint {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--text-muted);
  pointer-events: auto;
}

.notes-drawer {
  position: fixed;
  left: clamp(0.75rem, 2.5vw, 2rem);
  right: clamp(0.75rem, 2.5vw, 2rem);
  bottom: 3.1rem;
  max-height: 28vh;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid ${hexToRgba(theme.palette.accent, 0.45)};
  border-radius: 12px;
  padding: 0.85rem 1.1rem;
  z-index: 110;
  box-shadow: 0 -10px 35px rgba(0, 0, 0, 0.55);
  display: none;
  flex-direction: column;
  gap: 0.45rem;
  overflow-y: auto;
}

.notes-drawer.open {
  display: flex;
}

.notes-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--accent);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.notes-drawer-body {
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--text-secondary);
}

/* ============================================
   ANIMATIONS BASE
   ============================================ */
.reveal {
  opacity: 0;
  transform: translateY(16px);
  transition: opacity 0.5s var(--ease-out-expo), transform 0.5s var(--ease-out-expo);
}

.slide.active .reveal {
  opacity: 1;
  transform: none;
}

/* ============================================
   RESPONSIVE BREAKPOINTS
   ============================================ */
@media (max-width: 960px) {
  .hero-layout {
    grid-template-columns: 1fr;
  }
  .cards-grid.cols-3,
  .cards-grid.cols-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .slide-hint,
  .deck-port-badge {
    display: none;
  }
}

@media (max-height: 700px) {
  .slide {
    padding: clamp(2.8rem, 6vh, 3.3rem) clamp(1rem, 2.5vw, 2rem);
  }
  .slide-title {
    font-size: clamp(1.35rem, 3.8vw, 2.3rem);
  }
  .slide-heading {
    font-size: clamp(1.1rem, 2.2vw, 1.55rem);
  }
}

@media (max-height: 600px) {
  .slide-subtitle {
    display: none;
  }
  .nav-dots {
    display: none;
  }
  .slide-hint {
    display: none;
  }
}

@media (max-height: 500px) {
  .slide {
    padding: 2.4rem 0.85rem;
  }
  .slide-title {
    font-size: clamp(1.15rem, 3.5vw, 1.75rem);
  }
  .slide-body {
    font-size: clamp(0.75rem, 1.4vw, 0.95rem);
  }
}

@media (max-width: 600px) {
  .split-layout,
  .split-layout.asymmetric,
  .grid-2,
  .cards-grid.cols-2,
  .cards-grid.cols-3,
  .cards-grid.cols-4,
  .hero-badges-grid {
    grid-template-columns: 1fr;
  }
  .nav-dots {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .slide,
  .reveal,
  .progress-bar,
  .nav-dot,
  .ctrl-btn {
    transition: none;
  }
  .reveal {
    opacity: 1;
    transform: none;
  }
}

@media print {
  body {
    overflow: visible;
    height: auto;
  }
  .deck-stage {
    height: auto;
    overflow: visible;
  }
  .slide {
    position: relative;
    inset: auto;
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: none;
    page-break-after: always;
    break-after: page;
    height: 100vh;
    overflow: hidden;
  }
  .deck-header,
  .deck-nav,
  .progress-track,
  .progress-bar,
  .nav-dots,
  .notes-drawer {
    display: none;
  }
  .reveal {
    opacity: 1;
    transform: none;
  }
}
`.trim();
};

const buildDeckScript = (totalSlides: number): string => `
(() => {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const dots = Array.from(document.querySelectorAll('.nav-dot'));
  const progressBar = document.getElementById('progressBar');
  const slideCounter = document.getElementById('slideCounter');
  const notesDrawer = document.getElementById('notesDrawer');
  const notesBtn = document.getElementById('notesBtn');
  const notesTitle = document.getElementById('notesTitle');
  const notesBody = document.getElementById('notesBody');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const closeNotesBtn = document.getElementById('closeNotesBtn');

  const total = slides.length || ${totalSlides};
  const padWidth = Math.max(2, String(total).length);
  let currentIndex = 0;
  let notesOpen = false;
  let touchStartX = 0;
  let touchStartY = 0;

  const formatCounter = (idx) => {
    const cur = String(idx + 1).padStart(padWidth, '0');
    const max = String(total).padStart(padWidth, '0');
    return cur + ' / ' + max;
  };

  const renderState = () => {
    slides.forEach((slideEl, idx) => {
      const isActive = idx === currentIndex;
      slideEl.classList.toggle('active', isActive);
      slideEl.setAttribute('aria-hidden', isActive ? 'false' : 'true');
    });

    dots.forEach((dot, idx) => {
      const isActive = idx === currentIndex;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-current', isActive ? 'step' : 'false');
    });

    if (progressBar) {
      const pct = total > 0 ? ((currentIndex + 1) / total) * 100 : 100;
      progressBar.style.width = pct.toFixed(2) + '%';
    }

    if (slideCounter) {
      slideCounter.textContent = formatCounter(currentIndex);
    }

    const activeSlide = slides[currentIndex];
    if (activeSlide && notesBody && notesTitle) {
      const noteText = activeSlide.getAttribute('data-notes') || '';
      const slideLabel = activeSlide.getAttribute('data-title') || ('Slide ' + (currentIndex + 1));
      notesTitle.textContent = 'Speaker Notes - ' + formatCounter(currentIndex) + ' (' + slideLabel + ')';
      notesBody.textContent = noteText;
    }

    if (prevBtn) {
      prevBtn.disabled = currentIndex === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = currentIndex >= total - 1;
    }
  };

  const goToSlide = (targetIndex) => {
    if (total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, targetIndex));
    if (clamped !== currentIndex) {
      currentIndex = clamped;
      renderState();
    }
  };

  const nextSlide = () => goToSlide(currentIndex + 1);
  const prevSlide = () => goToSlide(currentIndex - 1);

  const toggleNotes = (forceState) => {
    notesOpen = typeof forceState === 'boolean' ? forceState : !notesOpen;
    if (notesDrawer) {
      notesDrawer.classList.toggle('open', notesOpen);
    }
    if (notesBtn) {
      notesBtn.classList.toggle('is-active', notesOpen);
      notesBtn.setAttribute('aria-expanded', notesOpen ? 'true' : 'false');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  };

  if (prevBtn) prevBtn.addEventListener('click', prevSlide);
  if (nextBtn) nextBtn.addEventListener('click', nextSlide);
  if (notesBtn) notesBtn.addEventListener('click', () => toggleNotes());
  if (closeNotesBtn) closeNotesBtn.addEventListener('click', () => toggleNotes(false));
  if (fullscreenBtn) fullscreenBtn.addEventListener('click', toggleFullscreen);

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const raw = dot.getAttribute('data-slide-index');
      const idx = raw ? Number.parseInt(raw, 10) : 0;
      if (!Number.isNaN(idx)) {
        goToSlide(idx);
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
      event.preventDefault();
      nextSlide();
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
      event.preventDefault();
      prevSlide();
    } else if (event.key === 'Home') {
      event.preventDefault();
      goToSlide(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      goToSlide(total - 1);
    } else if (event.key === 'n' || event.key === 'N') {
      event.preventDefault();
      toggleNotes();
    } else if (event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      toggleFullscreen();
    } else if (event.key === 'Escape') {
      if (notesOpen) {
        event.preventDefault();
        toggleNotes(false);
      }
    }
  });

  document.addEventListener('touchstart', (event) => {
    if (event.changedTouches && event.changedTouches.length > 0) {
      touchStartX = event.changedTouches[0].clientX;
      touchStartY = event.changedTouches[0].clientY;
    }
  }, { passive: true });

  document.addEventListener('touchend', (event) => {
    if (!event.changedTouches || event.changedTouches.length === 0) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        nextSlide();
      } else {
        prevSlide();
      }
    }
  }, { passive: true });

  renderState();
})();
`.trim();

export const renderStandaloneHtmlDeck = (
  deck: DeckDefinition,
  theme: DeckTheme,
  opts: HtmlRenderOptions,
): string => {
  const totalSlides = deck.slides.length;
  const initialPct = totalSlides > 0 ? (1 / totalSlides) * 100 : 100;
  const initialCounter = formatSlideCounter(0, totalSlides);

  const slidesHtml = deck.slides
    .map((slide, index) => {
      const activeClass = index === 0 ? ' active' : '';
      const notesAttr = escapeHtmlAttr(slide.notes.trim() || slide.title);
      const titleAttr = escapeHtmlAttr(slide.title);
      const innerHtml = renderSlideInnerHtml(slide, theme, opts);
      return [
        `<section class="slide${activeClass}" data-notes="${notesAttr}" data-title="${titleAttr}" aria-hidden="${index === 0 ? 'false' : 'true'}">`,
        '  <div class="slide-content">',
        innerHtml,
        '  </div>',
        '</section>',
      ].join('\n');
    })
    .join('\n');

  const dotsHtml = deck.slides
    .map((_, index) => {
      const activeClass = index === 0 ? ' active' : '';
      return `<button type="button" class="nav-dot${activeClass}" data-slide-index="${index}" aria-label="Go to slide ${index + 1}"></button>`;
    })
    .join('');

  const initialNotes = deck.slides[0]?.notes.trim() || deck.slides[0]?.title || '';
  const initialTitle = deck.slides[0]?.title || 'Slide 1';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(deck.title)} | Interactive Presentation</title>
  <style>
${buildDeckCss(theme)}
  </style>
</head>
<body>
  <div class="progress-track" aria-hidden="true"></div>
  <div id="progressBar" class="progress-bar" style="width: ${initialPct.toFixed(2)}%;"></div>

  <header class="deck-header">
    <div class="header-left">
      <a class="ctrl-btn" href="${escapeHtml(opts.hubHref)}">&larr; Back to Hub</a>
      <span class="deck-badge">${escapeHtml(deck.shortLabel)}</span>
      <span class="deck-port-badge">${escapeHtml(deck.portRange)}</span>
    </div>
    <div class="header-right">
      <span id="slideCounter" class="slide-counter">${escapeHtml(initialCounter)}</span>
      <button type="button" id="notesBtn" class="ctrl-btn" aria-expanded="false">Notes [N]</button>
      <button type="button" id="fullscreenBtn" class="ctrl-btn">Fullscreen [F]</button>
    </div>
  </header>

  <main class="deck-stage" aria-live="polite">
${slidesHtml}
  </main>

  <aside id="notesDrawer" class="notes-drawer" aria-label="Speaker Notes">
    <div class="notes-drawer-head">
      <span id="notesTitle">Speaker Notes - ${escapeHtml(initialCounter)} (${escapeHtml(initialTitle)})</span>
      <button type="button" id="closeNotesBtn" class="ctrl-btn">Close [Esc]</button>
    </div>
    <p id="notesBody" class="notes-drawer-body">${escapeHtml(initialNotes)}</p>
  </aside>

  <nav class="deck-nav" aria-label="Slide Navigation">
    <div class="nav-controls">
      <button type="button" id="prevBtn" class="ctrl-btn" disabled>&larr; Prev</button>
      <button type="button" id="nextBtn" class="ctrl-btn">Next &rarr;</button>
    </div>
    <div class="nav-dots" role="tablist" aria-label="Slide Dots">${dotsHtml}</div>
    <div class="slide-hint">Arrows / Space / Home / End / [N] / [F]</div>
  </nav>

  <script>
${buildDeckScript(totalSlides)}
  </script>
</body>
</html>`;
};

export const renderHubIndexHtml = (decks: readonly DeckDefinition[]): string => {
  const deckCardsHtml = decks
    .map((deck) => {
      const theme = createDeckTheme(deck.id, deck.primaryAccent);
      const accentHex = toCssHex(theme.palette.accent);
      const tintHex = toCssHex(theme.palette.accentTint);
      const thumbSrc = resolveAssetSrc('../assets', deck.heroImage);
      const slideCountLabel = `${deck.slides.length} Slides`;
      const htmlHref = `${deck.filenameBase}.html`;
      const pptxHref = `${deck.filenameBase}.pptx`;

      return [
        `<article class="deck-card" style="border-color: ${hexToRgba(accentHex, 0.42)};">`,
        '  <div class="deck-thumb-wrap">',
        `    <img class="deck-thumb" src="${escapeHtml(thumbSrc)}" alt="${escapeHtmlAttr(deck.title)}" />`,
        '  </div>',
        '  <div class="deck-card-body">',
        '    <div class="deck-meta-row">',
        `      <span class="deck-pill" style="color: ${accentHex}; background: ${hexToRgba(tintHex, 0.72)}; border-color: ${hexToRgba(accentHex, 0.45)};">${escapeHtml(deck.badge)}</span>`,
        '      <div class="deck-badges-right">',
        `        <span class="meta-chip">${escapeHtml(slideCountLabel)}</span>`,
        `        <span class="meta-chip">Port ${escapeHtml(deck.portRange)}</span>`,
        '      </div>',
        '    </div>',
        `    <h2 class="deck-card-title">${escapeHtml(deck.title)}</h2>`,
        `    <p class="deck-card-desc">${escapeHtml(deck.subtitle)}</p>`,
        '  </div>',
        '  <div class="deck-card-actions">',
        `    <a class="btn-primary" href="${escapeHtml(htmlHref)}" style="background: ${accentHex};">Open Interactive HTML Deck</a>`,
        `    <a class="btn-secondary" href="${escapeHtml(pptxHref)}" download style="border-color: ${hexToRgba(accentHex, 0.5)}; color: ${accentHex};">Download Native PPTX</a>`,
        '  </div>',
        '</article>',
      ].join('\n');
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Distributed Systems Presentation Hub | ${decks.length} Decks</title>
  <style>
    :root {
      --bg-dark: #0b0f17;
      --bg-panel: #111827;
      --bg-card: #1e293b;
      --border-subtle: #334155;
      --text-primary: #f8fafc;
      --text-secondary: #e2e8f0;
      --text-muted: #94a3b8;
      --font-sans: ${FONT_SANS_STACK};
      --font-mono: ${FONT_MONO_STACK};
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background: radial-gradient(circle at top right, rgba(16, 185, 129, 0.08), transparent 45%),
                  radial-gradient(circle at bottom left, rgba(168, 85, 247, 0.08), transparent 45%),
                  var(--bg-dark);
      color: var(--text-primary);
      font-family: var(--font-sans);
      min-height: 100vh;
      padding: clamp(1.25rem, 3vw, 2.75rem);
      line-height: 1.5;
    }

    .hub-container {
      max-width: 1180px;
      margin: 0 auto;
    }

    .hub-header {
      margin-bottom: clamp(1.5rem, 3vw, 2.5rem);
    }

    .hub-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.35rem 0.85rem;
      border-radius: 999px;
      background: rgba(6, 78, 59, 0.55);
      border: 1px solid rgba(16, 185, 129, 0.45);
      color: #6ee7b7;
      font-family: var(--font-mono);
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      margin-bottom: 1rem;
    }

    .hub-title {
      font-size: clamp(1.9rem, 4vw, 3.1rem);
      font-weight: 800;
      letter-spacing: -0.025em;
      color: var(--text-primary);
      margin-bottom: 0.65rem;
      line-height: 1.12;
    }

    .hub-title-gradient {
      background: linear-gradient(90deg, #38bdf8, #10b981, #a855f7);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .hub-subtitle {
      color: var(--text-muted);
      font-size: clamp(0.9rem, 1.3vw, 1.05rem);
      max-width: 780px;
    }

    .decks-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.5rem;
    }

    .deck-card {
      background: rgba(17, 24, 39, 0.92);
      border: 1px solid var(--border-subtle);
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 18px 40px -20px rgba(0, 0, 0, 0.75);
      transition: transform 0.2s ease, border-color 0.2s ease;
    }

    .deck-card:hover {
      transform: translateY(-2px);
    }

    .deck-thumb-wrap {
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #0f172a;
      border-bottom: 1px solid rgba(51, 65, 85, 0.7);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .deck-thumb {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .deck-card-body {
      padding: 1.25rem 1.35rem 0.9rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      flex: 1;
    }

    .deck-meta-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .deck-pill {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.22rem 0.6rem;
      border-radius: 6px;
      border: 1px solid;
      letter-spacing: 0.05em;
    }

    .deck-badges-right {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .meta-chip {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-muted);
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(51, 65, 85, 0.7);
      padding: 0.2rem 0.5rem;
      border-radius: 6px;
    }

    .deck-card-title {
      font-size: 1.22rem;
      font-weight: 700;
      color: var(--text-primary);
      line-height: 1.25;
    }

    .deck-card-desc {
      font-size: 0.87rem;
      color: var(--text-secondary);
      line-height: 1.5;
    }

    .deck-card-actions {
      padding: 0.9rem 1.35rem 1.35rem;
      border-top: 1px solid rgba(30, 41, 59, 0.95);
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.65rem;
    }

    .btn-primary,
    .btn-secondary,
    .btn-compendium {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      text-decoration: none;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.65rem 0.9rem;
      border-radius: 10px;
      transition: opacity 0.2s ease, background-color 0.2s ease;
    }

    .btn-primary {
      color: #0b0f17;
    }

    .btn-primary:hover {
      opacity: 0.9;
    }

    .btn-secondary {
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid;
    }

    .btn-secondary:hover {
      background: rgba(30, 41, 59, 0.95);
    }

    .compendium-card {
      margin-top: 2rem;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid var(--border-subtle);
      border-radius: 16px;
      padding: 1.35rem 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.25rem;
      flex-wrap: wrap;
    }

    .compendium-eyebrow {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 0.08em;
      margin-bottom: 0.25rem;
    }

    .compendium-title {
      font-size: 1.08rem;
      font-weight: 700;
      color: var(--text-primary);
      margin-bottom: 0.25rem;
    }

    .compendium-desc {
      font-size: 0.84rem;
      color: var(--text-muted);
    }

    .compendium-links {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .btn-compendium {
      background: #1e293b;
      border: 1px solid #475569;
      color: var(--text-primary);
    }

    .btn-compendium:hover {
      background: #334155;
    }

    .hub-footer {
      margin-top: 2.25rem;
      text-align: center;
      font-family: var(--font-mono);
      font-size: 0.75rem;
      color: #64748b;
    }

    @media (max-width: 820px) {
      .decks-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 520px) {
      .deck-card-actions {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <div class="hub-container">
    <header class="hub-header">
      <div class="hub-eyebrow">
        <span>DEFENSE READY PRESENTATION HUB</span>
        <span>&bull;</span>
        <span>${decks.length} DEDICATED SLIDE DECKS (16 SLIDES EACH)</span>
      </div>
      <h1 class="hub-title">
        Distributed Systems <span class="hub-title-gradient">Presentation Suite</span>
      </h1>
      <p class="hub-subtitle">
        Select an interactive HTML presentation deck or download the native PowerPoint file below. Every system deck includes 16 viewport-locked slides, speaker notes, architectural diagrams, telemetry metrics, and formal proofs.
      </p>
    </header>

    <section class="decks-grid" aria-label="System Presentation Decks">
${deckCardsHtml}
    </section>

    <section class="compendium-card" aria-label="Unified Compendium and Documentation">
      <div>
        <div class="compendium-eyebrow">ALL-IN-ONE COMPENDIUM &amp; RESEARCH</div>
        <div class="compendium-title">Unified Masterclass Deck &amp; Architecture Specification</div>
        <div class="compendium-desc">Access the combined 4-system masterclass deck or inspect the underlying research documentation.</div>
      </div>
      <div class="compendium-links">
        <a class="btn-compendium" href="../distributed_systems_masterclass.pptx" download>Download Master PPTX</a>
        <a class="btn-compendium" href="../slides.html">Open Master HTML Slides</a>
        <a class="btn-compendium" href="../../docs/DISTRIBUTED_SYSTEMS_SHOWCASE_AND_FUTURE_RESEARCH.md">Research Specification (MD)</a>
      </div>
    </section>

    <footer class="hub-footer">
      Antigravity Distributed Systems Engineering Group &bull; Verified &amp; Defense Ready
    </footer>
  </div>
</body>
</html>`;
};
