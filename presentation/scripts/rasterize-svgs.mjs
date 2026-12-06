import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');

const VIEWPORT_WIDTH = 1000;
const VIEWPORT_HEIGHT = 560;
const SCALE_FACTOR = 2;
const TARGET_WIDTH = VIEWPORT_WIDTH * SCALE_FACTOR;
const TARGET_HEIGHT = VIEWPORT_HEIGHT * SCALE_FACTOR;

const DIAGRAMS = [
  'pd101-pipeline-architecture',
  'chronosfs-architecture',
  'synapsegrid-architecture',
  'vortexstream-architecture',
];

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function findHeadlessBrowser() {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          path.join(process.env.LOCALAPPDATA ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (path.isAbsolute(candidate)) {
      if (fs.existsSync(candidate)) return candidate;
    } else {
      const probe = spawnSync('which', [candidate], { encoding: 'utf8' });
      if (probe.status === 0 && probe.stdout.trim()) return probe.stdout.trim();
    }
  }

  throw new Error('No Chromium-based headless browser (Chrome or Edge) found.');
}

function verifyPngBuffer(buf, expectedWidth, expectedHeight, label) {
  if (buf.length < 24) {
    throw new Error(`${label}: PNG buffer too small (${buf.length} bytes)`);
  }
  if (!buf.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`${label}: Invalid PNG magic bytes (${buf.subarray(0, 8).toString('hex')})`);
  }
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') {
    throw new Error(`${label}: Expected IHDR chunk, got ${chunkType}`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(
      `${label}: Dimension mismatch; expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`,
    );
  }
  return { width, height, bytes: buf.length, magic: buf.subarray(0, 8).toString('hex') };
}

async function main() {
  const browserPath = findHeadlessBrowser();
  const tempProfileDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'svg-rasterize-'));

  console.log(`[rasterize-svgs] Using headless browser: ${browserPath}`);
  console.log(`[rasterize-svgs] Target resolution: ${TARGET_WIDTH}x${TARGET_HEIGHT} (${SCALE_FACTOR}x DPI)`);

  try {
    for (const name of DIAGRAMS) {
      const svgPath = path.join(ASSETS_DIR, `${name}.svg`);
      const pngPath = path.join(ASSETS_DIR, `${name}.png`);

      if (!fs.existsSync(svgPath)) {
        throw new Error(`Missing source SVG: ${svgPath}`);
      }

      const args = [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--hide-scrollbars',
        '--default-background-color=00000000',
        `--user-data-dir=${tempProfileDir}`,
        `--window-size=${VIEWPORT_WIDTH},${VIEWPORT_HEIGHT}`,
        `--force-device-scale-factor=${SCALE_FACTOR}`,
        `--screenshot=${pngPath}`,
        pathToFileURL(svgPath).href,
      ];

      const res = spawnSync(browserPath, args, {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30_000,
      });

      if (res.error) {
        throw res.error;
      }
      if (res.status !== 0) {
        throw new Error(
          `Browser exited with code ${res.status} for ${name}.svg: ${res.stderr || res.stdout}`,
        );
      }

      const pngBuffer = await fsp.readFile(pngPath);
      const meta = verifyPngBuffer(pngBuffer, TARGET_WIDTH, TARGET_HEIGHT, `${name}.png`);
      console.log(
        `[rasterize-svgs] OK ${name}.png | ${meta.width}x${meta.height} | ${meta.bytes} bytes | magic=${meta.magic}`,
      );
    }
  } finally {
    await fsp.rm(tempProfileDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error('[rasterize-svgs] Fatal error:', err);
  process.exit(1);
});
