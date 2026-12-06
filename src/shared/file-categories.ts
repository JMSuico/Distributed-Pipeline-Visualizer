import type { ZipEndMetadata } from './types.js';

export type { ZipEndMetadata };

export type OutputMode = 'SEPARATE_ZIPS' | 'SINGLE_ZIP';

export type FileCategoryKey =
  | 'MSWORD'
  | 'MSEXCEL'
  | 'POWERPOINT'
  | 'PDF'
  | 'TEXT'
  | 'PYTHON'
  | 'CSHARP'
  | 'JAVA'
  | 'CPP'
  | 'WEBDEV'
  | 'SCRIPTS'
  | 'IMAGES'
  | 'AUDIO'
  | 'VIDEO'
  | 'ARCHIVES'
  | 'OTHER';

export interface FileCategoryMeta {
  key: FileCategoryKey;
  label: string;
  folderName: string;
  zipFileName: string;
  color: string;
  extensions: string[];
}

export const FILE_CATEGORIES: Record<FileCategoryKey, FileCategoryMeta> = {
  MSWORD: {
    key: 'MSWORD',
    label: 'Microsoft Word',
    folderName: 'MSWORD',
    zipFileName: 'MSWORD FILES.zip',
    color: '#2B579A',
    extensions: ['docx', 'doc', 'dotx', 'docm'],
  },
  MSEXCEL: {
    key: 'MSEXCEL',
    label: 'Microsoft Excel & Data',
    folderName: 'MSEXCEL',
    zipFileName: 'MSEXCEL FILES.zip',
    color: '#217346',
    extensions: ['xlsx', 'xls', 'csv', 'xlsm', 'tsv'],
  },
  POWERPOINT: {
    key: 'POWERPOINT',
    label: 'Microsoft PowerPoint',
    folderName: 'POWERPOINT',
    zipFileName: 'POWERPOINT FILES.zip',
    color: '#D24726',
    extensions: ['pptx', 'ppt', 'ppsx', 'potx'],
  },
  PDF: {
    key: 'PDF',
    label: 'PDF Documents',
    folderName: 'PDF DOCUMENTS',
    zipFileName: 'PDF DOCUMENTS.zip',
    color: '#DC2626',
    extensions: ['pdf'],
  },
  TEXT: {
    key: 'TEXT',
    label: 'Text & Markdown Documents',
    folderName: 'TEXT DOCUMENTS',
    zipFileName: 'TEXT DOCUMENTS.zip',
    color: '#8B5CF6',
    extensions: ['txt', 'rtf', 'md', 'odt', 'pages', 'log', 'tex', 'epub'],
  },
  PYTHON: {
    key: 'PYTHON',
    label: 'Python Scripts',
    folderName: 'PYTHON FILES',
    zipFileName: 'PYTHON FILES.zip',
    color: '#3776AB',
    extensions: ['py', 'pyw', 'ipynb'],
  },
  CSHARP: {
    key: 'CSHARP',
    label: 'C# Source Code',
    folderName: 'C SHARP FILES',
    zipFileName: 'C SHARP FILES.zip',
    color: '#9B4F96',
    extensions: ['cs', 'csx'],
  },
  JAVA: {
    key: 'JAVA',
    label: 'Java Source & Bytecode',
    folderName: 'JAVA FILES',
    zipFileName: 'JAVA FILES.zip',
    color: '#ED8B00',
    extensions: ['java', 'jar', 'class'],
  },
  CPP: {
    key: 'CPP',
    label: 'C & C++ Source Files',
    folderName: 'C & CPP FILES',
    zipFileName: 'C & CPP FILES.zip',
    color: '#00599C',
    extensions: ['c', 'cpp', 'h', 'hpp', 'cc', 'cxx'],
  },
  WEBDEV: {
    key: 'WEBDEV',
    label: 'Web & Frontend Development',
    folderName: 'WEB DEV FILES',
    zipFileName: 'WEB DEV FILES.zip',
    color: '#06B6D4',
    extensions: ['html', 'htm', 'css', 'scss', 'js', 'jsx', 'ts', 'tsx', 'vue', 'json', 'php', 'sql', 'xml', 'yaml', 'yml'],
  },
  SCRIPTS: {
    key: 'SCRIPTS',
    label: 'Shell & Automation Scripts',
    folderName: 'SHELL SCRIPTS',
    zipFileName: 'SHELL SCRIPTS.zip',
    color: '#10B981',
    extensions: ['sh', 'bat', 'ps1', 'cmd'],
  },
  IMAGES: {
    key: 'IMAGES',
    label: 'Images & Graphics',
    folderName: 'IMAGE FILES',
    zipFileName: 'IMAGE FILES.zip',
    color: '#EC4899',
    extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'ico', 'tiff', 'tif', 'avif', 'heic', 'raw', 'psd', 'ai'],
  },
  AUDIO: {
    key: 'AUDIO',
    label: 'Music & Audio',
    folderName: 'AUDIO FILES',
    zipFileName: 'AUDIO FILES.zip',
    color: '#14B8A6',
    extensions: ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a', 'wma', 'mid', 'midi', 'opus', 'aiff'],
  },
  VIDEO: {
    key: 'VIDEO',
    label: 'Video Media',
    folderName: 'VIDEO FILES',
    zipFileName: 'VIDEO FILES.zip',
    color: '#F59E0B',
    extensions: ['mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v', '3gp', 'mpg', 'mpeg'],
  },
  ARCHIVES: {
    key: 'ARCHIVES',
    label: 'Archives & Packages',
    folderName: 'ARCHIVES',
    zipFileName: 'ARCHIVE FILES.zip',
    color: '#64748B',
    extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'],
  },
  OTHER: {
    key: 'OTHER',
    label: 'Other Binaries & Files',
    folderName: 'OTHER FILES',
    zipFileName: 'OTHER FILES.zip',
    color: '#475569',
    extensions: ['exe', 'dll', 'so', 'bin', 'dat', 'rtx'],
  },
};

/**
 * Determine the FileCategoryMeta from a file path or extension.
 */
export function categorizeFile(filePath: string): FileCategoryMeta {
  const lastDot = filePath.lastIndexOf('.');
  const ext = lastDot !== -1 ? filePath.slice(lastDot + 1).toLowerCase() : filePath.toLowerCase();
  for (const cat of Object.values(FILE_CATEGORIES)) {
    if (cat.extensions.includes(ext)) {
      return cat;
    }
  }
  return FILE_CATEGORIES.OTHER;
}

/**
 * Calculate dynamic scaling clone count for Layer 1 (3 to 6 clones)
 * based on detected format categories and total file count.
 */
export function calculateL1Clones(distinctCategoriesCount: number, fileCount: number): number {
  let clones = 3;
  if (distinctCategoriesCount >= 3) clones += 1;
  if (distinctCategoriesCount >= 5) clones += 1;
  if (fileCount > 50) clones += 1;
  return Math.min(6, Math.max(3, clones));
}

/**
 * Calculate dynamic scaling clone count for Layer 2 (4 to 8 clones)
 * based on active categorized folders and total items.
 */
export function calculateL2Clones(activeFolderCount: number, totalFiles: number): number {
  let clones = Math.max(4, activeFolderCount);
  if (totalFiles > 80) clones += 1;
  if (totalFiles > 150) clones += 1;
  return Math.min(8, Math.max(4, clones));
}

/**
 * Calculate dynamic scaling clone count for Layer 3 (5 to 10 clones)
 * based on active category ZIP archives to compress.
 */
export function calculateL3Clones(activeZipCount: number): number {
  return Math.min(10, Math.max(5, activeZipCount));
}

export const MAX_TOTAL_ZIP_SIZE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB = 10,737,418,240 bytes
export const MAX_TOTAL_ZIP_SIZE_LABEL = '10.00 GB';

/**
 * Format bytes into human-readable B, KB, MB, or GB.
 */
export function formatFileSize(bytes: number): string {
  if (bytes <= 0 || isNaN(bytes)) return '0 B';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1.0) {
    return `${gb.toFixed(2)} GB`;
  }
  const mb = bytes / (1024 * 1024);
  if (mb >= 1.0) {
    return `${mb.toFixed(2)} MB`;
  }
  const kb = bytes / 1024;
  if (kb >= 1.0) {
    return `${kb.toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

/**
 * Validates whether the cumulative size of selected archives is within the strict 10GB ceiling.
 */
export function validateZipUploadLimit(totalBytes: number): {
  valid: boolean;
  totalBytes: number;
  maxBytes: number;
  formattedTotal: string;
  formattedMax: string;
  error?: string;
} {
  const valid = totalBytes > 0 && totalBytes <= MAX_TOTAL_ZIP_SIZE_BYTES;
  const formattedTotal = formatFileSize(totalBytes);
  const formattedMax = formatFileSize(MAX_TOTAL_ZIP_SIZE_BYTES);
  return {
    valid,
    totalBytes,
    maxBytes: MAX_TOTAL_ZIP_SIZE_BYTES,
    formattedTotal,
    formattedMax,
    error: valid
      ? undefined
      : totalBytes <= 0
      ? 'No valid file data detected.'
      : `File size limit exceeded: Selected archives total ${formattedTotal}. Maximum allowed limit is ${formattedMax}.`,
  };
}

const ZIP_UTF8_DECODER = new TextDecoder('utf-8', { fatal: false });
const ZIP_EOCD_SIG = 0x06054b50;
const ZIP64_EOCD_LOCATOR_SIG = 0x07064b50;
const ZIP64_EOCD_RECORD_SIG = 0x06064b50;
const ZIP_CD_HEADER_SIG = 0x02014b50;
const ZIP_LFH_SIG = 0x04034b50;

/**
 * Locate the ZIP64 End of Central Directory Record offset inside `buffer`.
 */
const findZip64EocdOffset = (
  view: DataView,
  locOffset: number,
  zip64EocdAbsOffset?: number,
  bufferStartOffset?: number
): number | undefined => {
  if (locOffset < 56) {
    return undefined;
  }

  if (zip64EocdAbsOffset !== undefined) {
    if (bufferStartOffset !== undefined) {
      const shifted = zip64EocdAbsOffset - bufferStartOffset;
      if (shifted >= 0 && shifted + 56 <= locOffset && view.getUint32(shifted, true) === ZIP64_EOCD_RECORD_SIG) {
        return shifted;
      }
    }
    if (
      zip64EocdAbsOffset >= 0 &&
      zip64EocdAbsOffset + 56 <= locOffset &&
      view.getUint32(zip64EocdAbsOffset, true) === ZIP64_EOCD_RECORD_SIG
    ) {
      return zip64EocdAbsOffset;
    }
  }

  const minScan = Math.max(0, locOffset - 4096);
  for (let pos = locOffset - 56; pos >= minScan; pos--) {
    if (view.getUint32(pos, true) === ZIP64_EOCD_RECORD_SIG) {
      return pos;
    }
  }

  return undefined;
};

/**
 * Scan a bounded byte range for ZIP Central Directory or Local File Headers and decode entry names.
 */
const scanZipHeaders = (
  buffer: Uint8Array,
  view: DataView,
  startOffset: number,
  endOffset: number,
  signature: number,
  headerSize: number,
  nameLenOffset: number,
  extraLenOffset: number,
  commentLenOffset?: number
): string[] => {
  const names: string[] = [];
  let offset = startOffset;

  while (offset + headerSize <= endOffset) {
    if (view.getUint32(offset, true) === signature) {
      const fileNameLen = view.getUint16(offset + nameLenOffset, true);
      const extraLen = view.getUint16(offset + extraLenOffset, true);
      const commentLen =
        commentLenOffset !== undefined ? view.getUint16(offset + commentLenOffset, true) : 0;
      const nameStart = offset + headerSize;
      const nameEnd = nameStart + fileNameLen;

      if (nameEnd <= endOffset && fileNameLen > 0 && fileNameLen <= 4096) {
        const name = ZIP_UTF8_DECODER.decode(buffer.subarray(nameStart, nameEnd));
        if (name && !name.endsWith('/')) {
          names.push(name);
        }
      }

      offset += headerSize + fileNameLen + extraLen + commentLen;
    } else {
      offset++;
    }
  }

  return names;
};

/**
 * Parse Standard EOCD and ZIP64 EOCD Locator/Record metadata from a ZIP buffer or tail slice.
 */
export function parseZipEndMetadata(buffer: Uint8Array, totalFileSizeBytes?: number): ZipEndMetadata {
  const len = buffer.length;
  if (len < 22) {
    return { isZip64: false };
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const minScan = Math.max(0, len - 65557);
  let fallbackEocdOffset: number | undefined;
  let eocdOffset: number | undefined;

  for (let i = len - 22; i >= minScan; i--) {
    if (view.getUint32(i, true) === ZIP_EOCD_SIG) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen === len) {
        eocdOffset = i;
        break;
      }
      if (i + 22 + commentLen <= len && fallbackEocdOffset === undefined) {
        fallbackEocdOffset = i;
      }
    }
  }

  eocdOffset ??= fallbackEocdOffset;
  if (eocdOffset === undefined) {
    return { isZip64: false };
  }

  const locOffset = eocdOffset - 20;
  if (locOffset >= 0 && view.getUint32(locOffset, true) === ZIP64_EOCD_LOCATOR_SIG) {
    const zip64EocdAbsOffset = Number(view.getBigUint64(locOffset + 8, true));
    const bufferStartOffset =
      totalFileSizeBytes !== undefined && totalFileSizeBytes >= len ? totalFileSizeBytes - len : undefined;
    const z64Offset = findZip64EocdOffset(view, locOffset, zip64EocdAbsOffset, bufferStartOffset);

    if (z64Offset !== undefined) {
      return {
        isZip64: true,
        centralDirOffset: Number(view.getBigUint64(z64Offset + 48, true)),
        centralDirSize: Number(view.getBigUint64(z64Offset + 40, true)),
        totalEntries: Number(view.getBigUint64(z64Offset + 32, true)),
        eocdOffset,
      };
    }

    return { isZip64: true, eocdOffset };
  }

  return {
    isZip64: false,
    centralDirOffset: view.getUint32(eocdOffset + 16, true),
    centralDirSize: view.getUint32(eocdOffset + 12, true),
    totalEntries: view.getUint16(eocdOffset + 10, true),
    eocdOffset,
  };
}

/**
 * Extract file names from a ZIP or ZIP64 binary buffer without external dependencies.
 * Uses EOCD / ZIP64 EOCD metadata to bound Central Directory scans and ignore preceding decoy noise.
 */
export function extractZipFileNames(buffer: Uint8Array): string[] {
  const len = buffer.length;
  if (len === 0) {
    return [];
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const meta = parseZipEndMetadata(buffer);

  if (meta.eocdOffset !== undefined && meta.centralDirSize !== undefined && meta.centralDirSize > 0) {
    const locOffset = meta.eocdOffset - 20;
    const cdEnd = meta.isZip64
      ? (findZip64EocdOffset(view, locOffset) ?? Math.max(0, locOffset))
      : meta.eocdOffset;
    const cdStart = Math.max(0, cdEnd - meta.centralDirSize);
    const boundedNames = scanZipHeaders(buffer, view, cdStart, cdEnd, ZIP_CD_HEADER_SIG, 46, 28, 30, 32);
    return Array.from(new Set(boundedNames));
  }

  if (meta.eocdOffset !== undefined && meta.centralDirSize === 0) {
    return [];
  }

  let fileNames = scanZipHeaders(buffer, view, 0, len, ZIP_CD_HEADER_SIG, 46, 28, 30, 32);
  if (fileNames.length === 0) {
    fileNames = scanZipHeaders(buffer, view, 0, len, ZIP_LFH_SIG, 30, 26, 28);
  }

  return Array.from(new Set(fileNames));
}

export interface ZipAnalysisResult {
  totalFiles: number;
  distinctCategoriesCount: number;
  categories: FileCategoryKey[];
  activeFolderCount: number;
  folderNames: string[];
  l1Clones: number;
  l2Clones: number;
  l3Clones: number;
}

/**
 * Analyzes a list of file names or a zip buffer to compute dynamic scaling counts.
 */
export function analyzeFileNames(fileNames: string[]): ZipAnalysisResult {
  const categoriesSet = new Set<FileCategoryKey>();
  const foldersSet = new Set<string>();

  for (const name of fileNames) {
    const meta = categorizeFile(name);
    categoriesSet.add(meta.key);
    foldersSet.add(meta.folderName);
  }

  const distinctCategoriesCount = categoriesSet.size || 1;
  const totalFiles = fileNames.length;
  const activeFolderCount = foldersSet.size || 1;

  const l1Clones = calculateL1Clones(distinctCategoriesCount, totalFiles);
  const l2Clones = calculateL2Clones(activeFolderCount, totalFiles);
  const l3Clones = calculateL3Clones(activeFolderCount);

  return {
    totalFiles,
    distinctCategoriesCount,
    categories: Array.from(categoriesSet),
    activeFolderCount,
    folderNames: Array.from(foldersSet),
    l1Clones,
    l2Clones,
    l3Clones,
  };
}
