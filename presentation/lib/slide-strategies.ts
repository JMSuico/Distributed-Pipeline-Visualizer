import fs from 'node:fs';
import path from 'node:path';
import type PptxGenJS from 'pptxgenjs';
import { assertMinFont, resolveAccent, resolveTint } from './deck-theme.js';
import type {
  ArchitectureDiagramSlide,
  DeckDefinition,
  DeckTheme,
  FeatureCardsSlide,
  HeroSlide,
  ImageShowcaseSlide,
  MathProofSlide,
  MetricsDashboardSlide,
  SlideContent,
  SlideLayoutKind,
  TableSummarySlide,
  TwoColumnComparisonSlide
} from './types.js';

export interface SlideRenderContext {
  readonly pptx: PptxGenJS;
  readonly slide: PptxGenJS.Slide;
  readonly theme: DeckTheme;
  readonly slideNumber: number;
  readonly totalSlides: number;
  readonly assetsDir: string;
}

export type StrategyHandler = (
  spec: SlideContent,
  ctx: SlideRenderContext,
  deckShortLabel: string
) => void;

interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

interface BoxRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const hasPngSignature = (buf: Buffer): boolean =>
  buf.length >= 24 &&
  PNG_SIGNATURE.every((byte, idx) => buf[idx] === byte) &&
  buf[12] === 0x49 &&
  buf[13] === 0x48 &&
  buf[14] === 0x44 &&
  buf[15] === 0x52;

const isJpegSofMarker = (marker: number): boolean =>
  (marker >= 0xc0 && marker <= 0xc3) ||
  (marker >= 0xc5 && marker <= 0xc7) ||
  (marker >= 0xc9 && marker <= 0xcb) ||
  (marker >= 0xcd && marker <= 0xcf);

const parseJpegDimensions = (buf: Buffer, filePath: string): ImageDimensions => {
  let offset = 2;
  while (offset + 1 < buf.length) {
    while (offset < buf.length && buf[offset] !== 0xff) {
      offset += 1;
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buf.length) {
      break;
    }
    const marker = buf[offset];
    offset += 1;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      continue;
    }
    if (offset + 2 > buf.length) {
      break;
    }
    const segmentLength = buf.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buf.length) {
      throw new Error(`Invalid JPEG segment length in image: ${filePath}`);
    }
    if (isJpegSofMarker(marker)) {
      if (segmentLength < 7) {
        throw new Error(`Truncated JPEG SOF header in image: ${filePath}`);
      }
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      if (width <= 0 || height <= 0) {
        throw new Error(`Invalid JPEG dimensions (${width}x${height}) in image: ${filePath}`);
      }
      return { width, height };
    }
    offset += segmentLength;
  }
  throw new Error(`JPEG SOF marker not found in image: ${filePath}`);
};

export const readImageDimensions = (filePath: string): ImageDimensions => {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image asset not found: ${filePath}`);
  }
  const buf = fs.readFileSync(filePath);
  if (hasPngSignature(buf)) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width <= 0 || height <= 0) {
      throw new Error(`Invalid PNG dimensions (${width}x${height}) in image: ${filePath}`);
    }
    return { width, height };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    return parseJpegDimensions(buf, filePath);
  }
  throw new Error(`Unsupported image format (expected PNG or JPEG): ${filePath}`);
};

const resolveAssetPath = (assetsDir: string, imagePath: string): string =>
  path.isAbsolute(imagePath) ? imagePath : path.resolve(assetsDir, imagePath);

const fitImageContain = (dims: ImageDimensions, frame: BoxRect): BoxRect => {
  const scale = Math.min(frame.w / dims.width, frame.h / dims.height);
  const w = Number((dims.width * scale).toFixed(4));
  const h = Number((dims.height * scale).toFixed(4));
  const x = Number((frame.x + (frame.w - w) / 2).toFixed(4));
  const y = Number((frame.y + (frame.h - h) / 2).toFixed(4));
  return { x, y, w, h };
};

const addContainedImage = (
  slide: PptxGenJS.Slide,
  assetsDir: string,
  imagePath: string,
  frame: BoxRect
): void => {
  const resolvedPath = resolveAssetPath(assetsDir, imagePath);
  const dims = readImageDimensions(resolvedPath);
  const fitted = fitImageContain(dims, frame);
  slide.addImage({
    path: resolvedPath,
    x: fitted.x,
    y: fitted.y,
    w: fitted.w,
    h: fitted.h
  });
};

const addSlideChrome = (
  spec: SlideContent,
  ctx: SlideRenderContext,
  deckShortLabel: string,
  includeHeader: boolean
): void => {
  const { pptx, slide, theme, slideNumber, totalSlides } = ctx;
  const accent = resolveAccent(theme, spec.accent);

  slide.background = { color: theme.palette.bgDark };

  if (includeHeader) {
    slide.addText(spec.category.toUpperCase(), {
      x: 0.5,
      y: 0.28,
      w: 9.0,
      h: 0.26,
      fontSize: assertMinFont(theme.typography.badgePt),
      fontFace: theme.typography.headingFont,
      bold: true,
      color: accent,
      charSpacing: 1.1,
      margin: 0,
      valign: 'middle'
    });

    slide.addText(spec.title, {
      x: 0.5,
      y: 0.56,
      w: 9.0,
      h: 0.48,
      fontSize: assertMinFont(22),
      fontFace: theme.typography.headingFont,
      bold: true,
      color: theme.palette.textPrimary,
      margin: 0,
      valign: 'middle'
    });

    slide.addShape(pptx.ShapeType.line, {
      x: 0.5,
      y: 1.12,
      w: 9.0,
      h: 0,
      line: { color: theme.palette.borderSubtle, width: 1 }
    });
  }

  const pageLabel = `${String(slideNumber).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;

  slide.addText(deckShortLabel, {
    x: 0.5,
    y: 5.2,
    w: 6.5,
    h: 0.28,
    fontSize: assertMinFont(theme.typography.bodyPt),
    fontFace: theme.typography.bodyFont,
    color: theme.palette.textMuted,
    align: 'left',
    margin: 0,
    valign: 'middle'
  });

  slide.addText(pageLabel, {
    x: 7.2,
    y: 5.2,
    w: 2.3,
    h: 0.28,
    fontSize: assertMinFont(theme.typography.bodyPt),
    fontFace: theme.typography.monoFont,
    color: theme.palette.textMuted,
    align: 'right',
    margin: 0,
    valign: 'middle'
  });
};

const renderHeroSlide = (
  spec: HeroSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme, assetsDir } = ctx;
  const accent = resolveAccent(theme, spec.accent);
  const tint = resolveTint(theme, spec.accent);

  addSlideChrome(spec, ctx, deckShortLabel, false);

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 0.52,
    w: 4.9,
    h: 0.36,
    rectRadius: 0.08,
    fill: { color: tint },
    line: { color: accent, width: 1 }
  });

  slide.addText(spec.badge.toUpperCase(), {
    x: 0.62,
    y: 0.54,
    w: 4.66,
    h: 0.32,
    fontSize: assertMinFont(theme.typography.badgePt),
    fontFace: theme.typography.headingFont,
    bold: true,
    color: accent,
    margin: 0,
    valign: 'middle'
  });

  slide.addText(spec.headline, {
    x: 0.5,
    y: 1.0,
    w: 4.9,
    h: 1.44,
    fontSize: assertMinFont(32),
    fontFace: theme.typography.headingFont,
    bold: true,
    color: theme.palette.textPrimary,
    margin: 0,
    valign: 'top'
  });

  slide.addText(spec.subtitle, {
    x: 0.5,
    y: 2.52,
    w: 4.9,
    h: 0.98,
    fontSize: assertMinFont(15),
    fontFace: theme.typography.bodyFont,
    color: theme.palette.textSecondary,
    margin: 0,
    valign: 'top'
  });

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 5.55,
    y: 0.65,
    w: 3.95,
    h: 2.85,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgPanel },
    line: { color: theme.palette.borderSubtle, width: 1 }
  });

  addContainedImage(slide, assetsDir, spec.heroImagePath, {
    x: 5.61,
    y: 0.71,
    w: 3.83,
    h: 2.73
  });

  const count = Math.max(1, spec.badges.length);
  const gap = 0.18;
  const cardW = Number(((9.0 - gap * (count - 1)) / count).toFixed(4));

  spec.badges.forEach((badge, idx) => {
    const cardX = Number((0.5 + idx * (cardW + gap)).toFixed(4));
    const cardAccent = resolveAccent(theme, badge.accent ?? spec.accent);

    slide.addShape(pptx.ShapeType.roundRect, {
      x: cardX,
      y: 3.7,
      w: cardW,
      h: 1.35,
      rectRadius: 0.08,
      fill: { color: theme.palette.bgPanel },
      line: { color: cardAccent, width: 1 }
    });

    slide.addText(
      [
        {
          text: badge.label.toUpperCase(),
          options: {
            fontSize: assertMinFont(theme.typography.badgePt),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: cardAccent,
            breakLine: true
          }
        },
        {
          text: badge.value,
          options: {
            fontSize: assertMinFont(theme.typography.bodyPt),
            fontFace: theme.typography.bodyFont,
            bold: true,
            color: theme.palette.textPrimary,
            paraSpaceBefore: 4
          }
        }
      ],
      {
        x: cardX + 0.12,
        y: 3.8,
        w: cardW - 0.24,
        h: 1.15,
        margin: 0,
        valign: 'top'
      }
    );
  });
};

const renderTwoColumnComparison = (
  spec: TwoColumnComparisonSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme } = ctx;
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const columns = [
    { col: spec.left, x: 0.5 },
    { col: spec.right, x: 5.12 }
  ] as const;

  columns.forEach(({ col, x }) => {
    const colAccent = resolveAccent(theme, col.tone);
    const colTint = resolveTint(theme, col.tone);

    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 1.24,
      w: 4.38,
      h: 3.84,
      rectRadius: 0.08,
      fill: { color: theme.palette.bgPanel },
      line: { color: colAccent, width: 1.25 }
    });

    slide.addText(col.heading, {
      x: x + 0.16,
      y: 1.34,
      w: 4.06,
      h: 0.4,
      fontSize: assertMinFont(theme.typography.cardHeadingPt),
      fontFace: theme.typography.headingFont,
      bold: true,
      color: colAccent,
      margin: 0,
      valign: 'middle'
    });

    slide.addShape(pptx.ShapeType.line, {
      x: x + 0.16,
      y: 1.78,
      w: 4.06,
      h: 0,
      line: { color: theme.palette.borderSubtle, width: 0.75 }
    });

    const bulletsHeight = col.footerNote ? 2.56 : 3.12;
    const bulletRuns: PptxGenJS.TextProps[] = col.bullets.map((bullet) => ({
      text: bullet,
      options: {
        fontSize: assertMinFont(theme.typography.bodyPt),
        fontFace: theme.typography.bodyFont,
        color: theme.palette.textSecondary,
        bullet: { type: 'bullet', indent: 12 },
        paraSpaceAfter: 6
      }
    }));

    slide.addText(bulletRuns, {
      x: x + 0.16,
      y: 1.86,
      w: 4.06,
      h: bulletsHeight,
      margin: 0,
      valign: 'top'
    });

    if (col.footerNote) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: x + 0.16,
        y: 4.5,
        w: 4.06,
        h: 0.46,
        rectRadius: 0.06,
        fill: { color: colTint },
        line: { color: colAccent, width: 0.75 }
      });

      slide.addText(col.footerNote, {
        x: x + 0.26,
        y: 4.54,
        w: 3.86,
        h: 0.38,
        fontSize: assertMinFont(theme.typography.bodyPt),
        fontFace: theme.typography.bodyFont,
        bold: true,
        color: theme.palette.textPrimary,
        margin: 0,
        valign: 'middle'
      });
    }
  });
};

const renderImageShowcase = (
  spec: ImageShowcaseSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme, assetsDir } = ctx;
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const imgX = spec.imageSide === 'left' ? 0.5 : 4.95;
  const calloutsX = spec.imageSide === 'left' ? 5.3 : 0.5;
  const imgW = 4.55;
  const calloutsW = 4.2;

  slide.addShape(pptx.ShapeType.roundRect, {
    x: imgX,
    y: 1.24,
    w: imgW,
    h: 3.24,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgPanel },
    line: { color: theme.palette.borderSubtle, width: 1 }
  });

  addContainedImage(slide, assetsDir, spec.imagePath, {
    x: imgX + 0.08,
    y: 1.32,
    w: imgW - 0.16,
    h: 3.08
  });

  slide.addText(spec.caption, {
    x: imgX,
    y: 4.56,
    w: imgW,
    h: 0.52,
    fontSize: assertMinFont(theme.typography.bodyPt),
    fontFace: theme.typography.bodyFont,
    color: theme.palette.textMuted,
    margin: 0,
    valign: 'top'
  });

  const count = Math.max(1, spec.callouts.length);
  const gap = 0.14;
  const cardH = Number(((3.84 - gap * (count - 1)) / count).toFixed(4));

  spec.callouts.forEach((callout, idx) => {
    const cardY = Number((1.24 + idx * (cardH + gap)).toFixed(4));
    const cardAccent = resolveAccent(theme, callout.accent ?? spec.accent);

    slide.addShape(pptx.ShapeType.roundRect, {
      x: calloutsX,
      y: cardY,
      w: calloutsW,
      h: cardH,
      rectRadius: 0.08,
      fill: { color: theme.palette.bgPanel },
      line: { color: cardAccent, width: 1 }
    });

    slide.addText(
      [
        {
          text: `${callout.tag.toUpperCase()}  `,
          options: {
            fontSize: assertMinFont(theme.typography.badgePt),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: cardAccent
          }
        },
        {
          text: callout.heading,
          options: {
            fontSize: assertMinFont(15),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: theme.palette.textPrimary,
            breakLine: true
          }
        },
        {
          text: callout.body,
          options: {
            fontSize: assertMinFont(theme.typography.bodyPt),
            fontFace: theme.typography.bodyFont,
            color: theme.palette.textSecondary,
            paraSpaceBefore: 3
          }
        }
      ],
      {
        x: calloutsX + 0.14,
        y: cardY + 0.08,
        w: calloutsW - 0.28,
        h: cardH - 0.16,
        margin: 0,
        valign: 'top'
      }
    );
  });
};

const renderArchitectureDiagram = (
  spec: ArchitectureDiagramSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme, assetsDir } = ctx;
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const hasHighlights = spec.highlights.length > 0;
  const diagramPanelH = hasHighlights ? 2.66 : 3.5;

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 1.24,
    w: 9.0,
    h: diagramPanelH,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgPanel },
    line: { color: theme.palette.borderSubtle, width: 1 }
  });

  addContainedImage(slide, assetsDir, spec.diagramPngPath, {
    x: 0.6,
    y: 1.32,
    w: 8.8,
    h: diagramPanelH - 0.16
  });

  const captionY = hasHighlights ? 3.94 : 4.78;
  slide.addText(spec.caption, {
    x: 0.5,
    y: captionY,
    w: 9.0,
    h: 0.26,
    fontSize: assertMinFont(theme.typography.bodyPt),
    fontFace: theme.typography.bodyFont,
    italic: true,
    color: theme.palette.textMuted,
    align: 'center',
    margin: 0,
    valign: 'middle'
  });

  if (!hasHighlights) {
    return;
  }

  const count = spec.highlights.length;
  const gap = 0.16;
  const cardW = Number(((9.0 - gap * (count - 1)) / count).toFixed(4));

  spec.highlights.forEach((highlight, idx) => {
    const cardX = Number((0.5 + idx * (cardW + gap)).toFixed(4));
    const cardAccent = resolveAccent(theme, highlight.accent ?? spec.accent);

    slide.addShape(pptx.ShapeType.roundRect, {
      x: cardX,
      y: 4.24,
      w: cardW,
      h: 0.84,
      rectRadius: 0.06,
      fill: { color: theme.palette.bgCard },
      line: { color: cardAccent, width: 1 }
    });

    slide.addText(
      [
        {
          text: highlight.label,
          options: {
            fontSize: assertMinFont(theme.typography.badgePt),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: cardAccent,
            breakLine: true
          }
        },
        {
          text: highlight.detail,
          options: {
            fontSize: assertMinFont(theme.typography.bodyPt),
            fontFace: theme.typography.bodyFont,
            color: theme.palette.textSecondary,
            paraSpaceBefore: 2
          }
        }
      ],
      {
        x: cardX + 0.1,
        y: 4.3,
        w: cardW - 0.2,
        h: 0.72,
        margin: 0,
        valign: 'top'
      }
    );
  });
};

const renderFeatureCards = (
  spec: FeatureCardsSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme } = ctx;
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const cols = spec.columns;
  const rows = Math.max(1, Math.ceil(spec.cards.length / cols));
  const gapX = 0.18;
  const gapY = 0.18;
  const cardW = Number(((9.0 - gapX * (cols - 1)) / cols).toFixed(4));
  const cardH = Number(((3.84 - gapY * (rows - 1)) / rows).toFixed(4));

  spec.cards.forEach((card, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const cardX = Number((0.5 + col * (cardW + gapX)).toFixed(4));
    const cardY = Number((1.24 + row * (cardH + gapY)).toFixed(4));
    const cardAccent = resolveAccent(theme, card.accent ?? spec.accent);

    slide.addShape(pptx.ShapeType.roundRect, {
      x: cardX,
      y: cardY,
      w: cardW,
      h: cardH,
      rectRadius: 0.08,
      fill: { color: theme.palette.bgPanel },
      line: { color: cardAccent, width: 1 }
    });

    const runs: PptxGenJS.TextProps[] = [
      {
        text: card.tag.toUpperCase(),
        options: {
          fontSize: assertMinFont(theme.typography.badgePt),
          fontFace: theme.typography.headingFont,
          bold: true,
          color: cardAccent,
          breakLine: true
        }
      },
      {
        text: card.title,
        options: {
          fontSize: assertMinFont(theme.typography.cardHeadingPt),
          fontFace: theme.typography.headingFont,
          bold: true,
          color: theme.palette.textPrimary,
          paraSpaceBefore: 2,
          breakLine: true
        }
      },
      {
        text: card.body,
        options: {
          fontSize: assertMinFont(theme.typography.bodyPt),
          fontFace: theme.typography.bodyFont,
          color: theme.palette.textSecondary,
          paraSpaceBefore: 4,
          breakLine: Boolean(card.meta)
        }
      }
    ];

    if (card.meta) {
      runs.push({
        text: card.meta,
        options: {
          fontSize: assertMinFont(theme.typography.bodyPt),
          fontFace: theme.typography.monoFont,
          bold: true,
          color: theme.palette.textMuted,
          paraSpaceBefore: 4
        }
      });
    }

    slide.addText(runs, {
      x: cardX + 0.14,
      y: cardY + 0.1,
      w: cardW - 0.28,
      h: cardH - 0.2,
      margin: 0,
      valign: 'top'
    });
  });
};

const renderMetricsDashboard = (
  spec: MetricsDashboardSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme } = ctx;
  const accent = resolveAccent(theme, spec.accent);
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const totalMetrics = Math.max(1, spec.metrics.length);
  const cols = totalMetrics <= 4 ? totalMetrics : Math.ceil(totalMetrics / 2);
  const rows = Math.max(1, Math.ceil(totalMetrics / cols));
  const gapX = 0.18;
  const gapY = 0.16;
  const cardW = Number(((9.0 - gapX * (cols - 1)) / cols).toFixed(4));
  const cardH = Number(((2.3 - gapY * (rows - 1)) / rows).toFixed(4));
  const valueSize = rows === 1 ? 26 : 20;

  spec.metrics.forEach((metric, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const cardX = Number((0.5 + col * (cardW + gapX)).toFixed(4));
    const cardY = Number((1.24 + row * (cardH + gapY)).toFixed(4));
    const cardAccent = resolveAccent(theme, metric.accent ?? spec.accent);

    slide.addShape(pptx.ShapeType.roundRect, {
      x: cardX,
      y: cardY,
      w: cardW,
      h: cardH,
      rectRadius: 0.08,
      fill: { color: theme.palette.bgPanel },
      line: { color: cardAccent, width: 1 }
    });

    slide.addText(
      [
        {
          text: metric.label.toUpperCase(),
          options: {
            fontSize: assertMinFont(theme.typography.badgePt),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: theme.palette.textMuted,
            breakLine: true
          }
        },
        {
          text: metric.value,
          options: {
            fontSize: assertMinFont(valueSize),
            fontFace: theme.typography.headingFont,
            bold: true,
            color: cardAccent,
            paraSpaceBefore: 2,
            breakLine: true
          }
        },
        {
          text: metric.sublabel,
          options: {
            fontSize: assertMinFont(theme.typography.bodyPt),
            fontFace: theme.typography.bodyFont,
            color: theme.palette.textSecondary,
            paraSpaceBefore: 2
          }
        }
      ],
      {
        x: cardX + 0.14,
        y: cardY + 0.1,
        w: cardW - 0.28,
        h: cardH - 0.2,
        margin: 0,
        valign: 'middle'
      }
    );
  });

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 3.7,
    w: 9.0,
    h: 1.38,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgCard },
    line: { color: accent, width: 1.25 }
  });

  slide.addText(
    [
      {
        text: spec.summaryHeading,
        options: {
          fontSize: assertMinFont(theme.typography.cardHeadingPt),
          fontFace: theme.typography.headingFont,
          bold: true,
          color: accent,
          breakLine: true
        }
      },
      {
        text: spec.summaryBody,
        options: {
          fontSize: assertMinFont(theme.typography.bodyPt),
          fontFace: theme.typography.bodyFont,
          color: theme.palette.textSecondary,
          paraSpaceBefore: 4
        }
      }
    ],
    {
      x: 0.68,
      y: 3.82,
      w: 8.64,
      h: 1.14,
      margin: 0,
      valign: 'top'
    }
  );
};

const renderTableSummary = (
  spec: TableSummarySlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme } = ctx;
  const accent = resolveAccent(theme, spec.accent);
  const tint = resolveTint(theme, spec.accent);
  addSlideChrome(spec, ctx, deckShortLabel, true);

  const hasBanner = Boolean(spec.bannerHeading || spec.bannerBody);
  const tableMaxH = hasBanner ? 2.74 : 3.84;
  const colCount = Math.max(1, spec.headers.length);
  const colW = Array.from({ length: colCount }, () =>
    Number((9.0 / colCount).toFixed(3))
  );

  const headerRow: PptxGenJS.TableRow = spec.headers.map((header) => ({
    text: header,
    options: {
      fontSize: assertMinFont(theme.typography.bodyPt),
      fontFace: theme.typography.headingFont,
      bold: true,
      color: theme.palette.textPrimary,
      fill: { color: tint },
      border: { type: 'solid', color: theme.palette.borderSubtle, pt: 1 },
      align: 'left',
      valign: 'middle',
      margin: [0.05, 0.08, 0.05, 0.08]
    }
  }));

  const bodyRows: PptxGenJS.TableRow[] = spec.rows.map((row, rowIdx) =>
    row.map((cell) => ({
      text: cell,
      options: {
        fontSize: assertMinFont(theme.typography.bodyPt),
        fontFace: theme.typography.bodyFont,
        color: theme.palette.textSecondary,
        fill: {
          color: rowIdx % 2 === 0 ? theme.palette.bgPanel : theme.palette.bgCard
        },
        border: { type: 'solid', color: theme.palette.borderSubtle, pt: 0.75 },
        align: 'left',
        valign: 'middle',
        margin: [0.04, 0.08, 0.04, 0.08]
      }
    }))
  );

  const allRows: PptxGenJS.TableRow[] = [headerRow, ...bodyRows];
  const rowH = Number(
    Math.min(0.54, tableMaxH / Math.max(1, allRows.length)).toFixed(3)
  );

  slide.addTable(allRows, {
    x: 0.5,
    y: 1.24,
    w: 9.0,
    colW,
    rowH,
    fontSize: assertMinFont(theme.typography.bodyPt),
    fontFace: theme.typography.bodyFont,
    color: theme.palette.textSecondary,
    border: { type: 'solid', color: theme.palette.borderSubtle, pt: 0.75 }
  });

  if (!hasBanner) {
    return;
  }

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 4.1,
    w: 9.0,
    h: 0.98,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgCard },
    line: { color: accent, width: 1 }
  });

  const bannerRuns: PptxGenJS.TextProps[] = [];
  if (spec.bannerHeading) {
    bannerRuns.push({
      text: spec.bannerHeading,
      options: {
        fontSize: assertMinFont(15),
        fontFace: theme.typography.headingFont,
        bold: true,
        color: accent,
        breakLine: Boolean(spec.bannerBody)
      }
    });
  }
  if (spec.bannerBody) {
    bannerRuns.push({
      text: spec.bannerBody,
      options: {
        fontSize: assertMinFont(theme.typography.bodyPt),
        fontFace: theme.typography.bodyFont,
        color: theme.palette.textSecondary,
        paraSpaceBefore: spec.bannerHeading ? 2 : 0
      }
    });
  }

  slide.addText(bannerRuns, {
    x: 0.68,
    y: 4.16,
    w: 8.64,
    h: 0.86,
    margin: 0,
    valign: 'middle'
  });
};

const renderMathProof = (
  spec: MathProofSlide,
  ctx: SlideRenderContext,
  deckShortLabel: string
): void => {
  const { pptx, slide, theme } = ctx;
  const accent = resolveAccent(theme, spec.accent);
  const tint = resolveTint(theme, spec.accent);
  addSlideChrome(spec, ctx, deckShortLabel, true);

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 1.24,
    w: 9.0,
    h: 1.5,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgPanel },
    line: { color: accent, width: 1.25 }
  });

  const formulaRuns: PptxGenJS.TextProps[] = spec.formulaLines.map((line) => ({
    text: line,
    options: {
      fontSize: assertMinFont(theme.typography.monoPt),
      fontFace: theme.typography.monoFont,
      bold: true,
      color: theme.palette.textPrimary,
      paraSpaceAfter: 4
    }
  }));

  slide.addText(formulaRuns, {
    x: 0.7,
    y: 1.32,
    w: 8.6,
    h: 1.34,
    margin: 0,
    valign: 'middle'
  });

  const hasVerification = Boolean(spec.verificationNote);
  const explanationH = hasVerification ? 1.58 : 2.2;

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 2.88,
    w: 9.0,
    h: explanationH,
    rectRadius: 0.08,
    fill: { color: theme.palette.bgCard },
    line: { color: theme.palette.borderSubtle, width: 1 }
  });

  slide.addText(spec.explanationTitle, {
    x: 0.68,
    y: 2.96,
    w: 8.64,
    h: 0.34,
    fontSize: assertMinFont(theme.typography.cardHeadingPt),
    fontFace: theme.typography.headingFont,
    bold: true,
    color: accent,
    margin: 0,
    valign: 'middle'
  });

  const pointRuns: PptxGenJS.TextProps[] = spec.points.map((point) => ({
    text: point,
    options: {
      fontSize: assertMinFont(theme.typography.bodyPt),
      fontFace: theme.typography.bodyFont,
      color: theme.palette.textSecondary,
      bullet: { type: 'bullet', indent: 12 },
      paraSpaceAfter: 4
    }
  }));

  slide.addText(pointRuns, {
    x: 0.68,
    y: 3.34,
    w: 8.64,
    h: explanationH - 0.52,
    margin: 0,
    valign: 'top'
  });

  if (spec.verificationNote) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.5,
      y: 4.56,
      w: 9.0,
      h: 0.52,
      rectRadius: 0.06,
      fill: { color: tint },
      line: { color: accent, width: 1 }
    });

    slide.addText(spec.verificationNote, {
      x: 0.68,
      y: 4.62,
      w: 8.64,
      h: 0.4,
      fontSize: assertMinFont(theme.typography.bodyPt),
      fontFace: theme.typography.bodyFont,
      bold: true,
      color: theme.palette.textPrimary,
      margin: 0,
      valign: 'middle'
    });
  }
};

const createStrategyHandler = <K extends SlideLayoutKind>(
  expectedKind: K,
  renderer: (
    spec: Extract<SlideContent, { readonly kind: K }>,
    ctx: SlideRenderContext,
    deckShortLabel: string
  ) => void
): StrategyHandler => {
  const isExpected = (
    spec: SlideContent
  ): spec is Extract<SlideContent, { readonly kind: K }> => spec.kind === expectedKind;

  return (spec, ctx, deckShortLabel) => {
    if (!isExpected(spec)) {
      throw new Error(
        `Slide strategy mismatch: expected "${expectedKind}", received "${spec.kind}"`
      );
    }
    renderer(spec, ctx, deckShortLabel);
  };
};

export const SLIDE_STRATEGIES: Readonly<Record<SlideLayoutKind, StrategyHandler>> = {
  Hero: createStrategyHandler('Hero', renderHeroSlide),
  TwoColumnComparison: createStrategyHandler(
    'TwoColumnComparison',
    renderTwoColumnComparison
  ),
  ImageShowcase: createStrategyHandler('ImageShowcase', renderImageShowcase),
  ArchitectureDiagram: createStrategyHandler(
    'ArchitectureDiagram',
    renderArchitectureDiagram
  ),
  FeatureCards: createStrategyHandler('FeatureCards', renderFeatureCards),
  MetricsDashboard: createStrategyHandler('MetricsDashboard', renderMetricsDashboard),
  TableSummary: createStrategyHandler('TableSummary', renderTableSummary),
  MathProof: createStrategyHandler('MathProof', renderMathProof)
};

export const renderDeckSlides = (
  pptx: PptxGenJS,
  deck: DeckDefinition,
  theme: DeckTheme,
  assetsDir: string
): void => {
  pptx.layout = 'LAYOUT_16x9';
  const totalSlides = deck.slides.length;

  deck.slides.forEach((spec, index) => {
    const slide = pptx.addSlide();
    const ctx: SlideRenderContext = {
      pptx,
      slide,
      theme,
      slideNumber: index + 1,
      totalSlides,
      assetsDir
    };
    const handler = SLIDE_STRATEGIES[spec.kind];
    handler(spec, ctx, deck.shortLabel);
    slide.addNotes(spec.notes);
  });
};
