import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PptxGenJS from 'pptxgenjs';
import { ALL_DECKS } from './lib/deck-definitions.js';
import { createDeckTheme } from './lib/deck-theme.js';
import { renderHubIndexHtml, renderStandaloneHtmlDeck } from './lib/html-deck-renderer.js';
import { sanitizeAndValidatePptx } from './lib/ooxml-sanitizer.js';
import { renderDeckSlides } from './lib/slide-strategies.js';
import type { DeckDefinition } from './lib/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, 'assets');
const DECKS_DIR = path.resolve(__dirname, 'decks');

const buildSingleDeck = async (deck: DeckDefinition): Promise<void> => {
  const theme = createDeckTheme(deck.id, deck.primaryAccent);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Antigravity Distributed Systems Engineering Group';
  pptx.company = 'Parallel and Distributed Computing Architecture';
  pptx.title = deck.title;
  pptx.subject = deck.subtitle;

  renderDeckSlides(pptx, deck, theme, ASSETS_DIR);

  const pptxPath = path.join(DECKS_DIR, `${deck.filenameBase}.pptx`);
  await pptx.writeFile({ fileName: pptxPath });

  const sanitizeResult = sanitizeAndValidatePptx(pptxPath);
  if (!sanitizeResult.valid) {
    throw new Error(
      `OOXML validation failed for ${deck.filenameBase}.pptx: missingTargets=${sanitizeResult.missingTargets.join('; ')}`,
    );
  }

  const htmlContent = renderStandaloneHtmlDeck(deck, theme, {
    assetsRelativePrefix: '../assets',
    hubHref: 'index.html',
  });
  const htmlPath = path.join(DECKS_DIR, `${deck.filenameBase}.html`);
  fs.writeFileSync(htmlPath, htmlContent, 'utf8');

  console.log(
    `[OK] ${deck.filenameBase}: PPTX (${sanitizeResult.fixedPhantomOverrides.length} phantom overrides pruned, ${sanitizeResult.fixedXmlEntities.length} XML entries escaped) + HTML (${deck.slides.length} slides)`,
  );
};

const runAll = async (): Promise<void> => {
  fs.mkdirSync(DECKS_DIR, { recursive: true });

  for (const deck of ALL_DECKS) {
    await buildSingleDeck(deck);
  }

  const hubHtml = renderHubIndexHtml(ALL_DECKS);
  fs.writeFileSync(path.join(DECKS_DIR, 'index.html'), hubHtml, 'utf8');
  console.log(`[OK] Presentation Hub written: ${path.join(DECKS_DIR, 'index.html')}`);
};

runAll().catch((err: unknown) => {
  console.error('Deck generation failed:', err);
  process.exit(1);
});
