import { describe, it, expect } from 'vitest';
import {
  calculateL1Clones,
  calculateL2Clones,
  calculateL3Clones,
  analyzeFileNames,
  categorizeFile,
} from '../src/shared/file-categories.js';

describe('Dynamic Worker Clone Scaling & Concurrency Pool', () => {
  function calculateLayer1Clones(fileCount: number, totalSizeBytes: number): number {
    const sizeMb = totalSizeBytes / (1024 * 1024);
    if (fileCount > 200 || sizeMb > 50) return 6;
    if (fileCount > 100 || sizeMb > 25) return 4;
    if (fileCount > 20 || sizeMb > 5) return 2;
    return 1;
  }

  function calculateLayer2Clones(categoryCounts: Record<string, number>): number {
    const activeCategories = Object.values(categoryCounts).filter((c) => c > 0).length;
    return Math.min(8, Math.max(2, activeCategories));
  }

  function calculateLayer3Clones(categoryCount: number, speedMultiplier: number): number {
    const base = Math.min(10, categoryCount * 2);
    return Math.min(10, Math.ceil(base * (speedMultiplier >= 2 ? 1.5 : 1)));
  }

  it('scales Layer 1 up to 6 clones under heavy payloads', () => {
    expect(calculateLayer1Clones(5, 1024 * 1024)).toBe(1);
    expect(calculateLayer1Clones(50, 10 * 1024 * 1024)).toBe(2);
    expect(calculateLayer1Clones(150, 30 * 1024 * 1024)).toBe(4);
    expect(calculateLayer1Clones(300, 75 * 1024 * 1024)).toBe(6);
  });

  it('scales Layer 2 up to 8 clones across diverse content categories', () => {
    const singleCategory = { images: 20, documents: 0, dataFiles: 0 };
    expect(calculateLayer2Clones(singleCategory)).toBe(2);

    const multiCategory = {
      images: 10,
      documents: 5,
      dataFiles: 15,
      code: 8,
      media: 2,
      archives: 1,
      others: 4,
    };
    expect(calculateLayer2Clones(multiCategory)).toBe(7);

    const allCategories = {
      images: 1,
      documents: 1,
      dataFiles: 1,
      code: 1,
      media: 1,
      archives: 1,
      others: 1,
      custom: 1,
      extra: 1,
    };
    expect(calculateLayer2Clones(allCategories)).toBe(8); // Capped at max 8
  });

  it('scales Layer 3 up to 10 parallel compression streams', () => {
    expect(calculateLayer3Clones(1, 1)).toBe(2);
    expect(calculateLayer3Clones(3, 1)).toBe(6);
    expect(calculateLayer3Clones(4, 2.5)).toBe(10); // Capped at max 10
  });

  it('distributes chunks evenly across active clone partitions', () => {
    const items = Array.from({ length: 100 }, (_, i) => `item_${i}`);
    const cloneCount = 4;
    const partitions: string[][] = Array.from({ length: cloneCount }, () => []);

    items.forEach((item, index) => {
      partitions[index % cloneCount].push(item);
    });

    expect(partitions.length).toBe(4);
    expect(partitions[0].length).toBe(25);
    expect(partitions[1].length).toBe(25);
    expect(partitions[2].length).toBe(25);
    expect(partitions[3].length).toBe(25);
  });

  it('verifies calculateL1Clones bounds (3 to 6 clones)', () => {
    expect(calculateL1Clones(1, 10)).toBe(3);
    expect(calculateL1Clones(3, 20)).toBe(4);
    expect(calculateL1Clones(5, 40)).toBe(5);
    expect(calculateL1Clones(5, 60)).toBe(6);
    expect(calculateL1Clones(6, 200)).toBe(6); // Capped at 6
  });

  it('verifies calculateL2Clones bounds (4 to 8 clones)', () => {
    expect(calculateL2Clones(2, 20)).toBe(4);
    expect(calculateL2Clones(5, 50)).toBe(5);
    expect(calculateL2Clones(6, 90)).toBe(7);
    expect(calculateL2Clones(6, 160)).toBe(8); // Capped at 8
  });

  it('verifies calculateL3Clones bounds (5 to 10 clones)', () => {
    expect(calculateL3Clones(2)).toBe(5);
    expect(calculateL3Clones(6)).toBe(6);
    expect(calculateL3Clones(8)).toBe(8);
    expect(calculateL3Clones(12)).toBe(10); // Capped at 10
  });

  it('analyzes multi-format payload and derives automated clone deployment scaling', () => {
    const sampleFiles = [
      'App.cs', 'index.ts', 'server.py', 'User.java', 'main.c', 'script.php',
      'spec.pdf', 'table.xlsx', 'report.docx', 'flyer.pub',
      'hero.png', 'photo.jpg', 'avatar.webp',
      'demo.mp4', 'intro.mov', 'clip.webm',
      'track.mp3', 'sound.wav', 'podcast.m4a',
      'archive.zip', 'dump.bin'
    ];

    const result = analyzeFileNames(sampleFiles);
    expect(result.totalFiles).toBe(21);
    expect(result.distinctCategoriesCount).toBe(13);
    expect(result.categories).toContain('CSHARP');
    expect(result.categories).toContain('PYTHON');
    expect(result.categories).toContain('MSWORD');
    expect(result.categories).toContain('MSEXCEL');
    expect(result.categories).toContain('IMAGES');
    expect(result.categories).toContain('VIDEO');
    expect(result.categories).toContain('AUDIO');
    expect(result.categories).toContain('ARCHIVES');
    expect(result.l1Clones).toBe(5); // 3 + 1 (>=3 cats) + 1 (>=5 cats) = 5
    expect(result.l2Clones).toBe(8); // Capped at max 8
    expect(result.l3Clones).toBe(10); // Capped at max 10
  });
});
