import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import type { OoxmlSanitizeResult } from './types.js';

const CONTENT_TYPES_ENTRY = '[Content_Types].xml';
const PRESENTATION_XML_ENTRY = 'ppt/presentation.xml';
const UNESCAPED_AMP_RE = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
const UNESCAPED_AMP_GLOBAL_RE = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g;

interface ContentTypeDefault {
  readonly extension: string;
  readonly contentType: string;
}

interface ContentTypeOverride {
  readonly partName: string;
  readonly contentType: string;
}

interface ParsedContentTypes {
  readonly xmlDeclaration: string;
  readonly typesOpenTag: string;
  readonly defaults: readonly ContentTypeDefault[];
  readonly overrides: readonly ContentTypeOverride[];
}

interface RelsAuditResult {
  readonly missingTargets: readonly string[];
  readonly hasDuplicateIds: boolean;
}

const REQUIRED_MEDIA_DEFAULTS: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

const isXmlOrRelsEntry = (entryName: string): boolean =>
  entryName.endsWith('.xml') || entryName.endsWith('.rels');

const normalizeZipPath = (rawPath: string): string =>
  rawPath.replace(/\\/g, '/').replace(/^\/+/, '');

const escapeXmlAttribute = (value: string): string =>
  value
    .replace(UNESCAPED_AMP_GLOBAL_RE, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const parseXmlAttributes = (rawAttributes: string): ReadonlyMap<string, string> => {
  const attrs = new Map<string, string>();
  const attrPattern = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match = attrPattern.exec(rawAttributes);
  while (match !== null) {
    const key = match[1];
    const value = match[2] ?? match[3] ?? '';
    attrs.set(key, value);
    match = attrPattern.exec(rawAttributes);
  }
  return attrs;
};

const escapeUnescapedAmpersands = (
  xml: string,
): { readonly text: string; readonly changed: boolean } => {
  let changed = false;
  const parts = xml.split(/(<!\[CDATA\[[\s\S]*?\]\]>)/g);
  const sanitized = parts
    .map((part) => {
      if (part.startsWith('<![CDATA[')) {
        return part;
      }
      return part.replace(UNESCAPED_AMP_GLOBAL_RE, () => {
        changed = true;
        return '&amp;';
      });
    })
    .join('');
  return { text: sanitized, changed };
};

const findTagEnd = (xml: string, startIndex: number): number => {
  let quote: '"' | "'" | null = null;
  for (let i = startIndex; i < xml.length; i += 1) {
    const ch = xml[i];
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '<') {
        return -1;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '<') {
      return -1;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
};

/**
 * Validates XML well-formedness across structure, root element matching,
 * tag nesting, and unescaped ampersands outside CDATA sections.
 */
const isWellFormedXml = (rawXml: string): boolean => {
  const xml = rawXml.charCodeAt(0) === 0xfeff ? rawXml.slice(1) : rawXml;
  if (xml.trim().length === 0) {
    return false;
  }

  const stack: string[] = [];
  let rootSeen = false;
  let cursor = 0;

  while (cursor < xml.length) {
    const nextLt = xml.indexOf('<', cursor);
    const textChunk = nextLt === -1 ? xml.slice(cursor) : xml.slice(cursor, nextLt);

    if (textChunk.length > 0) {
      if ((!rootSeen || stack.length === 0) && textChunk.trim().length > 0) {
        return false;
      }
      if (UNESCAPED_AMP_RE.test(textChunk)) {
        return false;
      }
    }

    if (nextLt === -1) {
      break;
    }

    if (xml.startsWith('<!--', nextLt)) {
      const endComment = xml.indexOf('-->', nextLt + 4);
      if (endComment === -1) {
        return false;
      }
      cursor = endComment + 3;
      continue;
    }

    if (xml.startsWith('<![CDATA[', nextLt)) {
      if (stack.length === 0) {
        return false;
      }
      const endCdata = xml.indexOf(']]>', nextLt + 9);
      if (endCdata === -1) {
        return false;
      }
      cursor = endCdata + 3;
      continue;
    }

    if (xml.startsWith('<?', nextLt)) {
      const endPi = xml.indexOf('?>', nextLt + 2);
      if (endPi === -1) {
        return false;
      }
      cursor = endPi + 2;
      continue;
    }

    if (xml.startsWith('<!', nextLt)) {
      const endDecl = findTagEnd(xml, nextLt + 2);
      if (endDecl === -1) {
        return false;
      }
      cursor = endDecl + 1;
      continue;
    }

    if (xml.startsWith('</', nextLt)) {
      const endClose = xml.indexOf('>', nextLt + 2);
      if (endClose === -1) {
        return false;
      }
      const closeBody = xml.slice(nextLt + 2, endClose).trim();
      if (!/^[A-Za-z_][\w:.-]*$/.test(closeBody)) {
        return false;
      }
      const expected = stack.pop();
      if (expected !== closeBody) {
        return false;
      }
      cursor = endClose + 1;
      continue;
    }

    if (rootSeen && stack.length === 0) {
      return false;
    }

    const endTag = findTagEnd(xml, nextLt + 1);
    if (endTag === -1) {
      return false;
    }

    const rawBody = xml.slice(nextLt + 1, endTag);
    if (UNESCAPED_AMP_RE.test(rawBody)) {
      return false;
    }

    const isSelfClosing = rawBody.trimEnd().endsWith('/');
    const trimmedBody = (isSelfClosing ? rawBody.trimEnd().slice(0, -1) : rawBody).trim();
    const nameMatch = /^([A-Za-z_][\w:.-]*)/.exec(trimmedBody);
    if (nameMatch === null) {
      return false;
    }

    const tagName = nameMatch[1];
    rootSeen = true;
    if (!isSelfClosing) {
      stack.push(tagName);
    }
    cursor = endTag + 1;
  }

  return rootSeen && stack.length === 0;
};

const collectZipFileEntries = (zip: AdmZip): ReadonlySet<string> => {
  const entries = new Set<string>();
  for (const entry of zip.getEntries()) {
    if (!entry.isDirectory) {
      entries.add(normalizeZipPath(entry.entryName));
    }
  }
  return entries;
};

const collectMediaExtensions = (zipEntries: ReadonlySet<string>): ReadonlySet<string> => {
  const extensions = new Set<string>();
  for (const entryName of zipEntries) {
    if (!entryName.startsWith('ppt/media/')) {
      continue;
    }
    const ext = path.posix.extname(entryName).replace(/^\./, '').toLowerCase();
    if (ext.length > 0) {
      extensions.add(ext);
    }
  }
  return extensions;
};

const parseContentTypesXml = (xml: string): ParsedContentTypes | null => {
  const declMatch = /^(?:\uFEFF)?(\s*<\?xml[^?]*\?>\s*)?/.exec(xml);
  const xmlDeclaration = declMatch?.[1]?.trim() ?? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const typesOpenMatch = /<Types\b[^>]*>/.exec(xml);
  if (typesOpenMatch === null) {
    return null;
  }

  const defaults: ContentTypeDefault[] = [];
  const defaultPattern = /<Default\b([^>]*?)(?:\/>|>\s*<\/Default>)/g;
  let defaultMatch = defaultPattern.exec(xml);
  while (defaultMatch !== null) {
    const attrs = parseXmlAttributes(defaultMatch[1]);
    const extension = attrs.get('Extension') ?? '';
    const contentType = attrs.get('ContentType') ?? '';
    if (extension.length > 0 && contentType.length > 0) {
      defaults.push({ extension, contentType });
    }
    defaultMatch = defaultPattern.exec(xml);
  }

  const overrides: ContentTypeOverride[] = [];
  const overridePattern = /<Override\b([^>]*?)(?:\/>|>\s*<\/Override>)/g;
  let overrideMatch = overridePattern.exec(xml);
  while (overrideMatch !== null) {
    const attrs = parseXmlAttributes(overrideMatch[1]);
    const partName = attrs.get('PartName') ?? '';
    const contentType = attrs.get('ContentType') ?? '';
    if (partName.length > 0 && contentType.length > 0) {
      overrides.push({ partName, contentType });
    }
    overrideMatch = overridePattern.exec(xml);
  }

  return {
    xmlDeclaration,
    typesOpenTag: typesOpenMatch[0],
    defaults,
    overrides,
  };
};

const serializeContentTypesXml = (
  xmlDeclaration: string,
  typesOpenTag: string,
  defaults: readonly ContentTypeDefault[],
  overrides: readonly ContentTypeOverride[],
): string => {
  const defaultNodes = defaults
    .map(
      (item) =>
        `<Default Extension="${escapeXmlAttribute(item.extension)}" ContentType="${escapeXmlAttribute(item.contentType)}"/>`,
    )
    .join('');
  const overrideNodes = overrides
    .map(
      (item) =>
        `<Override PartName="${escapeXmlAttribute(item.partName)}" ContentType="${escapeXmlAttribute(item.contentType)}"/>`,
    )
    .join('');
  return `${xmlDeclaration}\n${typesOpenTag}${defaultNodes}${overrideNodes}</Types>`;
};

const sanitizeContentTypes = (
  zip: AdmZip,
  zipEntries: ReadonlySet<string>,
): readonly string[] => {
  const entry = zip.getEntry(CONTENT_TYPES_ENTRY);
  if (entry === null) {
    return [];
  }

  const rawXml = zip.readAsText(entry, 'utf8');
  const parsed = parseContentTypesXml(rawXml);
  if (parsed === null) {
    return [];
  }

  const mediaExtensions = collectMediaExtensions(zipEntries);
  const fixedPhantomOverrides: string[] = [];

  const dedupedDefaults = new Map<string, ContentTypeDefault>();
  for (const item of parsed.defaults) {
    const key = item.extension.toLowerCase();
    if (!dedupedDefaults.has(key)) {
      const normalizedType =
        key in REQUIRED_MEDIA_DEFAULTS && mediaExtensions.has(key)
          ? REQUIRED_MEDIA_DEFAULTS[key]
          : item.contentType;
      dedupedDefaults.set(key, {
        extension: item.extension,
        contentType: normalizedType,
      });
    }
  }

  for (const [ext, mime] of Object.entries(REQUIRED_MEDIA_DEFAULTS)) {
    if (mediaExtensions.has(ext) && !dedupedDefaults.has(ext)) {
      dedupedDefaults.set(ext, { extension: ext, contentType: mime });
    }
  }

  const dedupedOverrides = new Map<string, ContentTypeOverride>();
  for (const item of parsed.overrides) {
    const normalizedPart = normalizeZipPath(item.partName);
    if (!zipEntries.has(normalizedPart)) {
      fixedPhantomOverrides.push(item.partName);
      continue;
    }
    if (!dedupedOverrides.has(normalizedPart)) {
      dedupedOverrides.set(normalizedPart, item);
    }
  }

  const rebuiltXml = serializeContentTypesXml(
    parsed.xmlDeclaration,
    parsed.typesOpenTag,
    Array.from(dedupedDefaults.values()),
    Array.from(dedupedOverrides.values()),
  );

  if (rebuiltXml !== rawXml) {
    zip.updateFile(CONTENT_TYPES_ENTRY, Buffer.from(rebuiltXml, 'utf8'));
  }

  return fixedPhantomOverrides;
};

const getRelsOwnerFolder = (relsEntryName: string): string => {
  const normalized = normalizeZipPath(relsEntryName);
  const dir = path.posix.dirname(normalized);
  if (dir === '_rels' || dir === '.') {
    return '';
  }
  if (dir.endsWith('/_rels')) {
    return dir.slice(0, -'/_rels'.length);
  }
  return dir;
};

const resolveRelsTarget = (ownerFolder: string, rawTarget: string): string => {
  const withoutFragment = rawTarget.split('#')[0] ?? '';
  if (withoutFragment.length === 0) {
    return '';
  }
  if (withoutFragment.startsWith('/')) {
    return path.posix.normalize(withoutFragment.replace(/^\/+/, ''));
  }
  const combined = ownerFolder.length === 0 ? withoutFragment : `${ownerFolder}/${withoutFragment}`;
  return path.posix.normalize(combined);
};

const auditRelsEntry = (
  relsEntryName: string,
  relsXml: string,
  zipEntries: ReadonlySet<string>,
): RelsAuditResult => {
  const missingTargets: string[] = [];
  const seenIds = new Set<string>();
  let hasDuplicateIds = false;

  const ownerFolder = getRelsOwnerFolder(relsEntryName);
  const relPattern = /<Relationship\b([^>]*?)(?:\/>|>\s*<\/Relationship>)/g;
  let match = relPattern.exec(relsXml);

  while (match !== null) {
    const attrs = parseXmlAttributes(match[1]);
    const id = attrs.get('Id') ?? '';
    const target = attrs.get('Target') ?? '';
    const targetMode = attrs.get('TargetMode') ?? '';

    if (id.length === 0 || seenIds.has(id)) {
      hasDuplicateIds = true;
    } else {
      seenIds.add(id);
    }

    if (targetMode.toLowerCase() !== 'external') {
      const targetWithoutFragment = target.split('#')[0] ?? '';
      if (targetWithoutFragment.length === 0 && !target.startsWith('#')) {
        missingTargets.push(`${relsEntryName} -> (empty Target)`);
      } else if (targetWithoutFragment.length > 0) {
        const resolved = resolveRelsTarget(ownerFolder, target);
        if (resolved.startsWith('..') || !zipEntries.has(resolved)) {
          missingTargets.push(`${relsEntryName} -> ${resolved}`);
        }
      }
    }

    match = relPattern.exec(relsXml);
  }

  return { missingTargets, hasDuplicateIds };
};

const hasValidContentTypes = (
  zip: AdmZip,
  zipEntries: ReadonlySet<string>,
): boolean => {
  const entry = zip.getEntry(CONTENT_TYPES_ENTRY);
  if (entry === null) {
    return false;
  }

  const parsed = parseContentTypesXml(zip.readAsText(entry, 'utf8'));
  if (parsed === null) {
    return false;
  }

  const seenDefaults = new Map<string, string>();
  for (const item of parsed.defaults) {
    const key = item.extension.toLowerCase();
    if (seenDefaults.has(key)) {
      return false;
    }
    seenDefaults.set(key, item.contentType);
  }

  const mediaExtensions = collectMediaExtensions(zipEntries);
  for (const [ext, expectedMime] of Object.entries(REQUIRED_MEDIA_DEFAULTS)) {
    if (mediaExtensions.has(ext) && seenDefaults.get(ext) !== expectedMime) {
      return false;
    }
  }

  const seenOverrides = new Set<string>();
  for (const item of parsed.overrides) {
    const normalizedPart = normalizeZipPath(item.partName);
    if (!zipEntries.has(normalizedPart) || seenOverrides.has(normalizedPart)) {
      return false;
    }
    seenOverrides.add(normalizedPart);
  }

  return true;
};

const hasConsistentSlideCount = (
  zip: AdmZip,
  zipEntries: ReadonlySet<string>,
): boolean => {
  const presEntry = zip.getEntry(PRESENTATION_XML_ENTRY);
  if (presEntry === null) {
    return false;
  }

  const presXml = zip.readAsText(presEntry, 'utf8');
  const sldIdMatches = presXml.match(/<(?:p:)?sldId\b[^>]*>/g) ?? [];

  let slideFileCount = 0;
  for (const entryName of zipEntries) {
    if (/^ppt\/slides\/slide[^/]*\.xml$/.test(entryName)) {
      slideFileCount += 1;
    }
  }

  return sldIdMatches.length === slideFileCount;
};

const auditArchive = (
  pptxFilePath: string,
  fixedPhantomOverrides: readonly string[],
  fixedXmlEntities: readonly string[],
): OoxmlSanitizeResult => {
  if (!fs.existsSync(pptxFilePath)) {
    return {
      filePath: pptxFilePath,
      fixedPhantomOverrides,
      fixedXmlEntities,
      missingTargets: [pptxFilePath],
      valid: false,
    };
  }

  let zip: AdmZip;
  try {
    zip = new AdmZip(fs.readFileSync(pptxFilePath));
  } catch {
    return {
      filePath: pptxFilePath,
      fixedPhantomOverrides,
      fixedXmlEntities,
      missingTargets: [pptxFilePath],
      valid: false,
    };
  }

  const zipEntries = collectZipFileEntries(zip);
  const missingTargets: string[] = [];
  let allXmlWellFormed = true;
  let allRelsUnique = true;

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) {
      continue;
    }
    const entryName = normalizeZipPath(entry.entryName);
    if (!isXmlOrRelsEntry(entryName)) {
      continue;
    }
    const content = zip.readAsText(entry, 'utf8');
    if (!isWellFormedXml(content)) {
      allXmlWellFormed = false;
    }
    if (entryName.endsWith('.rels')) {
      const relAudit = auditRelsEntry(entryName, content, zipEntries);
      if (relAudit.hasDuplicateIds) {
        allRelsUnique = false;
      }
      missingTargets.push(...relAudit.missingTargets);
    }
  }

  const contentTypesValid = hasValidContentTypes(zip, zipEntries);
  const slideCountsMatch = hasConsistentSlideCount(zip, zipEntries);
  const hasRootRels = zipEntries.has('_rels/.rels');

  const valid =
    allXmlWellFormed &&
    allRelsUnique &&
    contentTypesValid &&
    slideCountsMatch &&
    hasRootRels &&
    missingTargets.length === 0;

  return {
    filePath: pptxFilePath,
    fixedPhantomOverrides,
    fixedXmlEntities,
    missingTargets,
    valid,
  };
};

/**
 * Repairs OOXML defects inside a PPTX archive (phantom Content_Types overrides,
 * missing/duplicate defaults, and unescaped XML entities) and validates archive integrity.
 */
export const sanitizeAndValidatePptx = (pptxFilePath: string): OoxmlSanitizeResult => {
  if (!fs.existsSync(pptxFilePath)) {
    return {
      filePath: pptxFilePath,
      fixedPhantomOverrides: [],
      fixedXmlEntities: [],
      missingTargets: [pptxFilePath],
      valid: false,
    };
  }

  let zip: AdmZip;
  try {
    zip = new AdmZip(fs.readFileSync(pptxFilePath));
  } catch {
    return {
      filePath: pptxFilePath,
      fixedPhantomOverrides: [],
      fixedXmlEntities: [],
      missingTargets: [pptxFilePath],
      valid: false,
    };
  }

  const zipEntries = collectZipFileEntries(zip);
  const fixedXmlEntities: string[] = [];

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) {
      continue;
    }
    const entryName = normalizeZipPath(entry.entryName);
    if (!isXmlOrRelsEntry(entryName)) {
      continue;
    }
    const rawXml = zip.readAsText(entry, 'utf8');
    const escaped = escapeUnescapedAmpersands(rawXml);
    if (escaped.changed) {
      zip.updateFile(entry.entryName, Buffer.from(escaped.text, 'utf8'));
      fixedXmlEntities.push(entryName);
    }
  }

  const fixedPhantomOverrides = sanitizeContentTypes(zip, zipEntries);

  fs.writeFileSync(pptxFilePath, zip.toBuffer());

  return auditArchive(pptxFilePath, fixedPhantomOverrides, fixedXmlEntities);
};

/**
 * Performs a read-only OOXML integrity audit on a PPTX archive without modifying the file.
 */
export const validatePptxIntegrity = (pptxFilePath: string): OoxmlSanitizeResult =>
  auditArchive(pptxFilePath, [], []);
