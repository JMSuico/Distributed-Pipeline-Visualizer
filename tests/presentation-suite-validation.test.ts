import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { describe, expect, it } from 'vitest';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const PRESENTATION_DIR = path.join(PROJECT_ROOT, 'presentation');
const DECKS_DIR = path.join(PRESENTATION_DIR, 'decks');
const ASSETS_DIR = path.join(PRESENTATION_DIR, 'assets');

const EXPECTED_SLIDE_COUNT = 16;
const MIN_FONT_SIZE_OOXML = 1400; // 14pt in OOXML hundredths of a point
const MIN_PNG_BYTES = 10 * 1024;
const PNG_MAGIC_BYTES: readonly number[] = [0x89, 0x50, 0x4e, 0x47];

const REQUIRED_PNG_ASSETS: readonly string[] = [
  'hero-pd101.png',
  'hero-chronosfs.png',
  'hero-synapsegrid.png',
  'hero-vortexstream.png',
  'pd101-pipeline-architecture.png',
  'chronosfs-architecture.png',
  'synapsegrid-architecture.png',
  'vortexstream-architecture.png',
];

const REQUIRED_JPG_ASSETS: readonly string[] = [
  'showcase-topology-dag.jpg',
  'showcase-telemetry-defense.jpg',
];

interface PptxDeckTarget {
  readonly label: string;
  readonly relativePath: string;
  readonly requiresEmbeddedMedia: boolean;
}

const PPTX_DECK_TARGETS: readonly PptxDeckTarget[] = [
  {
    label: 'Masterclass PPTX',
    relativePath: 'presentation/distributed_systems_masterclass.pptx',
    requiresEmbeddedMedia: false,
  },
  {
    label: 'Deck 01: PD-101 Distributed Pipeline Topology',
    relativePath: 'presentation/decks/01_PD101_Distributed_Pipeline_Topology.pptx',
    requiresEmbeddedMedia: true,
  },
  {
    label: 'Deck 02: ChronosFS Byzantine Filesystem',
    relativePath: 'presentation/decks/02_ChronosFS_Byzantine_Filesystem.pptx',
    requiresEmbeddedMedia: true,
  },
  {
    label: 'Deck 03: SynapseGrid Task Orchestrator',
    relativePath: 'presentation/decks/03_SynapseGrid_Task_Orchestrator.pptx',
    requiresEmbeddedMedia: true,
  },
  {
    label: 'Deck 04: VortexStream CRDT Processor',
    relativePath: 'presentation/decks/04_VortexStream_CRDT_Processor.pptx',
    requiresEmbeddedMedia: true,
  },
];

const DECK_HTML_FILENAMES: readonly string[] = [
  '01_PD101_Distributed_Pipeline_Topology.html',
  '02_ChronosFS_Byzantine_Filesystem.html',
  '03_SynapseGrid_Task_Orchestrator.html',
  '04_VortexStream_CRDT_Processor.html',
];

const DECK_PPTX_FILENAMES: readonly string[] = [
  '01_PD101_Distributed_Pipeline_Topology.pptx',
  '02_ChronosFS_Byzantine_Filesystem.pptx',
  '03_SynapseGrid_Task_Orchestrator.pptx',
  '04_VortexStream_CRDT_Processor.pptx',
];

const UNESCAPED_AMPERSAND_REGEX = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g;
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;
const BANNED_ASCII_PLACEHOLDERS: readonly string[] = [
  'sqcap',
  'T_infinity',
  '[>]',
  '[\u2713]',
];

const decodeXmlEntities = (value: string): string =>
  value
    .replace(/&#x([0-9a-fA-F]+);/g, (_match: string, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_match: string, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

const extractDrawingText = (xml: string, stripFieldElements = false): string => {
  const sanitized = stripFieldElements
    ? xml.replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, '')
    : xml;
  const matches = [...sanitized.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)];
  return matches.map((match) => decodeXmlEntities(match[1])).join(' ').trim();
};

const getAttribute = (tag: string, attrName: string): string | undefined => {
  const pattern = new RegExp(`\\b${attrName}\\s*=\\s*"([^"]*)"`, 'i');
  const match = pattern.exec(tag);
  return match ? match[1] : undefined;
};

const resolveRelsTarget = (relsEntryName: string, target: string): string => {
  const targetWithoutFragment = target.split('#')[0];
  if (targetWithoutFragment.startsWith('/')) {
    return path.posix.normalize(targetWithoutFragment.slice(1));
  }
  const relsDir = path.posix.dirname(relsEntryName);
  const ownerDir = relsDir === '_rels' ? '' : path.posix.dirname(relsDir);
  const joined =
    ownerDir === '' || ownerDir === '.'
      ? targetWithoutFragment
      : `${ownerDir}/${targetWithoutFragment}`;
  return path.posix.normalize(joined);
};

const openPptxArchive = (relativePath: string): {
  readonly zip: AdmZip;
  readonly entries: readonly AdmZip.IZipEntry[];
  readonly fileEntrySet: ReadonlySet<string>;
} => {
  const fullPath = path.join(PROJECT_ROOT, relativePath);
  expect(fs.existsSync(fullPath), `Missing PPTX file: ${relativePath}`).toBe(true);
  const zip = new AdmZip(fullPath);
  const entries = zip.getEntries();
  const fileEntrySet = new Set(
    entries
      .filter((entry) => !entry.isDirectory && !entry.entryName.endsWith('/'))
      .map((entry) => entry.entryName),
  );
  return { zip, entries, fileEntrySet };
};

describe('Presentation Suite Validation (Assets, PPTX OOXML, HTML Decks)', () => {
  describe('1. Visual Assets (8 PNGs + 2 JPGs)', () => {
    it.each(REQUIRED_PNG_ASSETS)(
      'verifies %s exists, exceeds 10KB, and starts with PNG magic bytes',
      (assetName) => {
        const assetPath = path.join(ASSETS_DIR, assetName);
        expect(fs.existsSync(assetPath), `Missing PNG asset: ${assetPath}`).toBe(true);

        const stats = fs.statSync(assetPath);
        expect(
          stats.size,
          `PNG asset ${assetName} is too small (${stats.size} bytes <= ${MIN_PNG_BYTES})`,
        ).toBeGreaterThan(MIN_PNG_BYTES);

        const buffer = fs.readFileSync(assetPath);
        const header = [buffer[0], buffer[1], buffer[2], buffer[3]];
        expect(
          header,
          `Invalid PNG magic bytes for ${assetName}: ${header.join(',')}`,
        ).toEqual(PNG_MAGIC_BYTES);
      },
    );

    it.each(REQUIRED_JPG_ASSETS)(
      'verifies %s exists and is non-empty',
      (assetName) => {
        const assetPath = path.join(ASSETS_DIR, assetName);
        expect(fs.existsSync(assetPath), `Missing JPG asset: ${assetPath}`).toBe(true);
        const stats = fs.statSync(assetPath);
        expect(stats.size, `JPG asset ${assetName} is empty`).toBeGreaterThan(0);
      },
    );
  });

  describe.each(PPTX_DECK_TARGETS)(
    '2. Strict OOXML Integrity: $label',
    ({ relativePath, requiresEmbeddedMedia }) => {
      it('validates [Content_Types].xml overrides all resolve to existing ZIP entries', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        expect(
          fileEntrySet.has('[Content_Types].xml'),
          `${relativePath}: missing [Content_Types].xml`,
        ).toBe(true);

        const contentTypesXml = zip.readAsText('[Content_Types].xml');
        const overrideTags = [...contentTypesXml.matchAll(/<Override\b[^>]*>/g)];
        expect(
          overrideTags.length,
          `${relativePath}: expected <Override> entries in [Content_Types].xml`,
        ).toBeGreaterThan(0);

        const phantomOverrides: string[] = [];
        for (const match of overrideTags) {
          const partName = getAttribute(match[0], 'PartName');
          expect(
            partName,
            `${relativePath}: <Override> missing PartName attribute: ${match[0]}`,
          ).toBeDefined();
          if (partName) {
            const normalized = partName.replace(/^\/+/, '');
            if (!fileEntrySet.has(normalized)) {
              phantomOverrides.push(partName);
            }
          }
        }

        expect(
          phantomOverrides,
          `${relativePath}: phantom [Content_Types].xml overrides: ${phantomOverrides.join(', ')}`,
        ).toEqual([]);
      });

      it('contains zero unescaped ampersands in docProps/app.xml, docProps/core.xml, and slide XMLs', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        const slideEntries = [...fileEntrySet]
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
          .sort();

        expect(
          fileEntrySet.has('docProps/app.xml'),
          `${relativePath}: missing docProps/app.xml`,
        ).toBe(true);
        expect(
          fileEntrySet.has('docProps/core.xml'),
          `${relativePath}: missing docProps/core.xml`,
        ).toBe(true);

        const entriesToCheck = ['docProps/app.xml', 'docProps/core.xml', ...slideEntries];
        const violations: string[] = [];

        for (const entryName of entriesToCheck) {
          const xml = zip.readAsText(entryName);
          const matches = xml.match(UNESCAPED_AMPERSAND_REGEX);
          if (matches && matches.length > 0) {
            violations.push(`${entryName} (${matches.length} unescaped &)`);
          }
        }

        expect(
          violations,
          `${relativePath}: unescaped XML ampersands found in ${violations.join(', ')}`,
        ).toEqual([]);
      });

      it('has unique relationship Ids and valid internal targets in every .rels file', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        const relsEntries = [...fileEntrySet].filter((name) => name.endsWith('.rels')).sort();

        expect(relsEntries).toContain('_rels/.rels');
        expect(relsEntries).toContain('ppt/_rels/presentation.xml.rels');

        const duplicateIds: string[] = [];
        const brokenTargets: string[] = [];

        for (const relsName of relsEntries) {
          const xml = zip.readAsText(relsName);
          const relTags = [...xml.matchAll(/<Relationship\b[^>]*>/g)];
          const seenIds = new Set<string>();

          for (const tagMatch of relTags) {
            const tag = tagMatch[0];
            const id = getAttribute(tag, 'Id');
            const target = getAttribute(tag, 'Target');
            const targetMode = getAttribute(tag, 'TargetMode');

            expect(id, `${relativePath} (${relsName}): Relationship missing Id`).toBeTruthy();
            expect(
              target,
              `${relativePath} (${relsName}): Relationship missing Target`,
            ).toBeTruthy();

            if (id) {
              if (seenIds.has(id)) {
                duplicateIds.push(`${relsName}: duplicate Id="${id}"`);
              }
              seenIds.add(id);
            }

            if (target && targetMode !== 'External') {
              const resolved = resolveRelsTarget(relsName, target);
              if (!fileEntrySet.has(resolved)) {
                brokenTargets.push(`${relsName}: ${target} -> ${resolved}`);
              }
            }
          }
        }

        expect(
          duplicateIds,
          `${relativePath}: duplicate relationship Ids: ${duplicateIds.join('; ')}`,
        ).toEqual([]);
        expect(
          brokenTargets,
          `${relativePath}: unresolved .rels targets: ${brokenTargets.join('; ')}`,
        ).toEqual([]);
      });

      it('contains exactly 16 slides and 16 non-empty notesSlides', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        const slideEntries = [...fileEntrySet].filter((name) =>
          /^ppt\/slides\/slide\d+\.xml$/.test(name),
        );
        const notesEntries = [...fileEntrySet].filter((name) =>
          /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name),
        );

        expect(slideEntries.length, `${relativePath}: expected 16 slides`).toBe(
          EXPECTED_SLIDE_COUNT,
        );
        expect(notesEntries.length, `${relativePath}: expected 16 notesSlides`).toBe(
          EXPECTED_SLIDE_COUNT,
        );

        for (let idx = 1; idx <= EXPECTED_SLIDE_COUNT; idx += 1) {
          const slidePath = `ppt/slides/slide${idx}.xml`;
          const notesPath = `ppt/notesSlides/notesSlide${idx}.xml`;
          expect(fileEntrySet.has(slidePath), `${relativePath}: missing ${slidePath}`).toBe(true);
          expect(fileEntrySet.has(notesPath), `${relativePath}: missing ${notesPath}`).toBe(true);

          const notesXml = zip.readAsText(notesPath);
          const notesText = extractDrawingText(notesXml, true);
          expect(
            notesText.length,
            `${relativePath}: empty speaker notes in ${notesPath}`,
          ).toBeGreaterThan(0);
        }
      });

      if (requiresEmbeddedMedia) {
        it('embeds at least 2 images in ppt/media/', () => {
          const { entries } = openPptxArchive(relativePath);
          const mediaImages = entries.filter(
            (entry) =>
              !entry.isDirectory &&
              !entry.entryName.endsWith('/') &&
              /^ppt\/media\/.+\.(png|jpe?g|gif|webp)$/i.test(entry.entryName) &&
              entry.header.size > 0,
          );

          expect(
            mediaImages.length,
            `${relativePath}: expected >= 2 embedded images in ppt/media/, found ${mediaImages.length}`,
          ).toBeGreaterThanOrEqual(2);
        });
      }

      it('enforces font size floor >= 14pt (sz >= 1400) across all slides', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        const slideEntries = [...fileEntrySet]
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
          .sort();

        const violations: string[] = [];
        let totalSizesChecked = 0;

        for (const slideName of slideEntries) {
          const xml = zip.readAsText(slideName);
          const sizeMatches = [...xml.matchAll(/\bsz="(\d+)"/g)];
          for (const match of sizeMatches) {
            totalSizesChecked += 1;
            const sizeVal = Number.parseInt(match[1], 10);
            if (sizeVal < MIN_FONT_SIZE_OOXML) {
              violations.push(`${slideName}: sz="${sizeVal}" (< ${MIN_FONT_SIZE_OOXML})`);
            }
          }
        }

        expect(
          totalSizesChecked,
          `${relativePath}: no sz="..." font size attributes found in slide XMLs`,
        ).toBeGreaterThan(0);
        expect(
          violations,
          `${relativePath}: font size floor violations: ${violations.join('; ')}`,
        ).toEqual([]);
      });

      it('contains zero raw ASCII placeholders and zero Unicode emojis in slides and notes', () => {
        const { zip, fileEntrySet } = openPptxArchive(relativePath);
        const textEntries = [...fileEntrySet]
          .filter(
            (name) =>
              /^ppt\/slides\/slide\d+\.xml$/.test(name) ||
              /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name),
          )
          .sort();

        const placeholderHits: string[] = [];
        const emojiHits: string[] = [];

        for (const entryName of textEntries) {
          const xml = zip.readAsText(entryName);
          const text = extractDrawingText(xml, entryName.includes('notesSlide'));

          for (const token of BANNED_ASCII_PLACEHOLDERS) {
            if (text.includes(token)) {
              placeholderHits.push(`${entryName} contains "${token}"`);
            }
          }

          if (EMOJI_REGEX.test(text)) {
            emojiHits.push(`${entryName} contains Unicode emoji`);
          }
        }

        expect(
          placeholderHits,
          `${relativePath}: raw ASCII placeholders found: ${placeholderHits.join('; ')}`,
        ).toEqual([]);
        expect(
          emojiHits,
          `${relativePath}: Unicode emojis found: ${emojiHits.join('; ')}`,
        ).toEqual([]);
      });
    },
  );

  describe('3. HTML Presentation Suite Integrity', () => {
    it.each(DECK_HTML_FILENAMES)(
      'validates %s is self-contained, responsive, has 16 slides with data-notes, and valid raster assets',
      (htmlFilename) => {
        const htmlPath = path.join(DECKS_DIR, htmlFilename);
        expect(fs.existsSync(htmlPath), `Missing HTML deck: ${htmlPath}`).toBe(true);

        const html = fs.readFileSync(htmlPath, 'utf8');

        expect(
          html.includes('cdn.tailwindcss.com'),
          `${htmlFilename}: must not depend on external cdn.tailwindcss.com script`,
        ).toBe(false);
        expect(
          html.includes('100dvh'),
          `${htmlFilename}: missing 100dvh viewport locking`,
        ).toBe(true);
        expect(
          html.includes('clamp('),
          `${htmlFilename}: missing clamp() responsive typography`,
        ).toBe(true);

        const slideTags = [
          ...html.matchAll(/<section\b[^>]*\bclass="[^"]*\bslide\b[^"]*"[^>]*>/g),
        ];
        expect(
          slideTags.length,
          `${htmlFilename}: expected 16 <section class="slide"> elements, found ${slideTags.length}`,
        ).toBe(EXPECTED_SLIDE_COUNT);

        slideTags.forEach((match, index) => {
          const notesAttr = getAttribute(match[0], 'data-notes');
          expect(
            notesAttr && notesAttr.trim().length > 0,
            `${htmlFilename}: slide #${index + 1} missing non-empty data-notes attribute`,
          ).toBe(true);
        });

        const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)];
        expect(
          imgTags.length,
          `${htmlFilename}: expected at least 1 <img> element referencing raster assets`,
        ).toBeGreaterThan(0);

        let rasterImageCount = 0;
        for (const imgMatch of imgTags) {
          const tag = imgMatch[0];
          const src = getAttribute(tag, 'src');
          expect(src && src.trim().length > 0, `${htmlFilename}: <img> missing src: ${tag}`).toBe(
            true,
          );

          if (src) {
            const cleanSrc = src.split('?')[0].split('#')[0];
            if (/\.(png|jpe?g)$/i.test(cleanSrc)) {
              rasterImageCount += 1;
            }
            if (!/^(https?:|data:)/i.test(cleanSrc)) {
              const resolvedAsset = path.resolve(DECKS_DIR, cleanSrc);
              expect(
                fs.existsSync(resolvedAsset),
                `${htmlFilename}: broken image src "${src}" (resolved to ${resolvedAsset})`,
              ).toBe(true);
            }
          }
        }

        expect(
          rasterImageCount,
          `${htmlFilename}: expected at least 1 .png/.jpg raster image reference`,
        ).toBeGreaterThan(0);
      },
    );

    it('validates presentation/decks/index.html links all 4 PPTX files and all 4 HTML decks', () => {
      const indexPath = path.join(DECKS_DIR, 'index.html');
      expect(fs.existsSync(indexPath), `Missing hub file: ${indexPath}`).toBe(true);

      const html = fs.readFileSync(indexPath, 'utf8');

      for (const pptxFilename of DECK_PPTX_FILENAMES) {
        expect(
          html.includes(pptxFilename),
          `index.html missing link to ${pptxFilename}`,
        ).toBe(true);
      }

      for (const deckHtmlFilename of DECK_HTML_FILENAMES) {
        expect(
          html.includes(deckHtmlFilename),
          `index.html missing link to ${deckHtmlFilename}`,
        ).toBe(true);
      }
    });
  });
});
