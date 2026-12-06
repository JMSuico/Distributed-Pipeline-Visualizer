import type { AccentKey, DeckId, DeckPalette, DeckTheme, TypographyScale } from './types.js';

const ACCENT_MAP: Readonly<Record<AccentKey, string>> = {
  emerald: '10B981',
  purple: 'A855F7',
  amber: 'F59E0B',
  cyan: '06B6D4',
  blue: '38BDF8',
  red: 'EF4444'
};

const TINT_MAP: Readonly<Record<AccentKey, string>> = {
  emerald: '064E3B',
  purple: '2E1065',
  amber: '451A03',
  cyan: '083344',
  blue: '0C4A6E',
  red: '450A0A'
};

const DEFAULT_TYPOGRAPHY: TypographyScale = {
  headingFont: 'Arial',
  bodyFont: 'Arial',
  monoFont: 'Consolas',
  minFontSize: 14,
  titlePt: 36,
  slideHeadingPt: 24,
  cardHeadingPt: 16,
  bodyPt: 14,
  monoPt: 14,
  badgePt: 14
};

export const createDeckTheme = (id: DeckId, primaryAccent: AccentKey): DeckTheme => {
  const palette: DeckPalette = {
    bgDark: '0B0F17',
    bgPanel: '111827',
    bgCard: '1E293B',
    borderSubtle: '334155',
    textPrimary: 'F8FAFC',
    textSecondary: 'E2E8F0',
    textMuted: 'CBD5E1',
    accent: ACCENT_MAP[primaryAccent],
    accentTint: TINT_MAP[primaryAccent],
    accents: ACCENT_MAP,
    tints: TINT_MAP
  };

  return {
    id,
    palette,
    typography: DEFAULT_TYPOGRAPHY,
    slideWidthIn: 10,
    slideHeightIn: 5.625,
    marginIn: 0.5
  };
};

export const resolveAccent = (theme: DeckTheme, key?: AccentKey): string =>
  key ? theme.palette.accents[key] : theme.palette.accent;

export const resolveTint = (theme: DeckTheme, key?: AccentKey): string =>
  key ? theme.palette.tints[key] : theme.palette.accentTint;

export const assertMinFont = (pt: number): number => (pt < 14 ? 14 : pt);
