export type DeckId = 'pd101' | 'chronosfs' | 'synapsegrid' | 'vortexstream';

export type AccentKey = 'emerald' | 'purple' | 'amber' | 'cyan' | 'blue' | 'red';

export type SlideLayoutKind =
  | 'Hero'
  | 'TwoColumnComparison'
  | 'ImageShowcase'
  | 'ArchitectureDiagram'
  | 'FeatureCards'
  | 'MetricsDashboard'
  | 'TableSummary'
  | 'MathProof';

export interface BadgeItem {
  readonly label: string;
  readonly value: string;
  readonly accent?: AccentKey;
}

export interface ComparisonColumn {
  readonly heading: string;
  readonly tone: AccentKey;
  readonly bullets: readonly string[];
  readonly footerNote?: string;
}

export interface CalloutItem {
  readonly tag: string;
  readonly heading: string;
  readonly body: string;
  readonly accent?: AccentKey;
}

export interface DiagramHighlight {
  readonly label: string;
  readonly detail: string;
  readonly accent?: AccentKey;
}

export interface FeatureCardItem {
  readonly tag: string;
  readonly title: string;
  readonly body: string;
  readonly meta?: string;
  readonly accent?: AccentKey;
}

export interface MetricItem {
  readonly label: string;
  readonly value: string;
  readonly sublabel: string;
  readonly accent?: AccentKey;
}

interface SlideBase {
  readonly kind: SlideLayoutKind;
  readonly category: string;
  readonly title: string;
  readonly accent?: AccentKey;
  readonly notes: string;
}

export interface HeroSlide extends SlideBase {
  readonly kind: 'Hero';
  readonly badge: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly heroImagePath: string;
  readonly badges: readonly BadgeItem[];
}

export interface TwoColumnComparisonSlide extends SlideBase {
  readonly kind: 'TwoColumnComparison';
  readonly left: ComparisonColumn;
  readonly right: ComparisonColumn;
}

export interface ImageShowcaseSlide extends SlideBase {
  readonly kind: 'ImageShowcase';
  readonly imagePath: string;
  readonly caption: string;
  readonly imageSide: 'left' | 'right';
  readonly callouts: readonly CalloutItem[];
}

export interface ArchitectureDiagramSlide extends SlideBase {
  readonly kind: 'ArchitectureDiagram';
  readonly diagramPngPath: string;
  readonly caption: string;
  readonly highlights: readonly DiagramHighlight[];
}

export interface FeatureCardsSlide extends SlideBase {
  readonly kind: 'FeatureCards';
  readonly columns: 2 | 3 | 4;
  readonly cards: readonly FeatureCardItem[];
}

export interface MetricsDashboardSlide extends SlideBase {
  readonly kind: 'MetricsDashboard';
  readonly metrics: readonly MetricItem[];
  readonly summaryHeading: string;
  readonly summaryBody: string;
}

export interface TableSummarySlide extends SlideBase {
  readonly kind: 'TableSummary';
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly bannerHeading?: string;
  readonly bannerBody?: string;
}

export interface MathProofSlide extends SlideBase {
  readonly kind: 'MathProof';
  readonly formulaLines: readonly string[];
  readonly explanationTitle: string;
  readonly points: readonly string[];
  readonly verificationNote?: string;
}

export type SlideContent =
  | HeroSlide
  | TwoColumnComparisonSlide
  | ImageShowcaseSlide
  | ArchitectureDiagramSlide
  | FeatureCardsSlide
  | MetricsDashboardSlide
  | TableSummarySlide
  | MathProofSlide;

export interface DeckDefinition {
  readonly id: DeckId;
  readonly filenameBase: string;
  readonly shortLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly portRange: string;
  readonly badge: string;
  readonly primaryAccent: AccentKey;
  readonly heroImage: string;
  readonly diagramPng: string;
  readonly slides: readonly SlideContent[];
}

export interface DeckPalette {
  readonly bgDark: string;
  readonly bgPanel: string;
  readonly bgCard: string;
  readonly borderSubtle: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly accent: string;
  readonly accentTint: string;
  readonly accents: Readonly<Record<AccentKey, string>>;
  readonly tints: Readonly<Record<AccentKey, string>>;
}

export interface TypographyScale {
  readonly headingFont: string;
  readonly bodyFont: string;
  readonly monoFont: string;
  readonly minFontSize: 14;
  readonly titlePt: number;
  readonly slideHeadingPt: number;
  readonly cardHeadingPt: number;
  readonly bodyPt: number;
  readonly monoPt: number;
  readonly badgePt: number;
}

export interface DeckTheme {
  readonly id: DeckId;
  readonly palette: DeckPalette;
  readonly typography: TypographyScale;
  readonly slideWidthIn: 10;
  readonly slideHeightIn: 5.625;
  readonly marginIn: 0.5;
}

export interface HtmlRenderOptions {
  readonly assetsRelativePrefix: string;
  readonly hubHref: string;
}

export interface SanitizeIssue {
  readonly entry: string;
  readonly message: string;
}

export interface OoxmlSanitizeResult {
  readonly filePath: string;
  readonly fixedPhantomOverrides: readonly string[];
  readonly fixedXmlEntities: readonly string[];
  readonly missingTargets: readonly string[];
  readonly valid: boolean;
}
