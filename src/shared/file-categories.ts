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

/**
 * Extract file names from a ZIP binary buffer without external dependencies.
 * Walks local file headers (0x04034b50) and central directory headers (0x02014b50).
 */
export function extractZipFileNames(buffer: Uint8Array): string[] {
  const fileNames: string[] = [];
  const len = buffer.length;
  let offset = 0;

  // 1. Primary: Scan for central directory headers: 0x50, 0x4b, 0x01, 0x02
  // Central directory is the complete master catalog of all entries in the ZIP archive
  while (offset + 46 <= len) {
    if (
      buffer[offset] === 0x50 &&
      buffer[offset + 1] === 0x4b &&
      buffer[offset + 2] === 0x01 &&
      buffer[offset + 3] === 0x02
    ) {
      const fileNameLen = buffer[offset + 28] | (buffer[offset + 29] << 8);
      const extraLen = buffer[offset + 30] | (buffer[offset + 31] << 8);
      const commentLen = buffer[offset + 32] | (buffer[offset + 33] << 8);
      const start = offset + 46;
      const end = start + fileNameLen;
      if (end <= len && fileNameLen > 0 && fileNameLen < 1024) {
        let name = '';
        for (let i = start; i < end; i++) {
          name += String.fromCharCode(buffer[i]);
        }
        if (name && !name.endsWith('/')) {
          fileNames.push(name);
        }
      }
      offset += 46 + fileNameLen + extraLen + commentLen;
    } else {
      offset++;
    }
  }

  // 2. Fallback: Scan for local file header signatures: 0x50, 0x4b, 0x03, 0x04
  // Used if only the front of the ZIP archive was buffered without the central directory
  if (fileNames.length === 0) {
    offset = 0;
    while (offset + 30 <= len) {
      if (
        buffer[offset] === 0x50 &&
        buffer[offset + 1] === 0x4b &&
        buffer[offset + 2] === 0x03 &&
        buffer[offset + 3] === 0x04
      ) {
        const fileNameLen = buffer[offset + 26] | (buffer[offset + 27] << 8);
        const extraLen = buffer[offset + 28] | (buffer[offset + 29] << 8);
        const start = offset + 30;
        const end = start + fileNameLen;
        if (end <= len && fileNameLen > 0 && fileNameLen < 1024) {
          let name = '';
          for (let i = start; i < end; i++) {
            name += String.fromCharCode(buffer[i]);
          }
          if (name && !name.endsWith('/')) {
            fileNames.push(name);
          }
        }
        offset += 30 + fileNameLen + extraLen;
      } else {
        offset++;
      }
    }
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
