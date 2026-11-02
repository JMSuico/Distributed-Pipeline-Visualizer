import { describe, it, expect } from 'vitest';
import { categorizeFile, FILE_CATEGORIES, OutputMode } from '../src/shared/file-categories.js';

describe('Granular File Categorization & Dual Output Modes', () => {
  it('categorizes office documents into specific application categories', () => {
    const docxMeta = categorizeFile('thesis_final.docx');
    expect(docxMeta.key).toBe('MSWORD');
    expect(docxMeta.folderName).toBe('MSWORD');
    expect(docxMeta.zipFileName).toBe('MSWORD FILES.zip');

    const xlsxMeta = categorizeFile('financial_ledger.xlsx');
    expect(xlsxMeta.key).toBe('MSEXCEL');
    expect(xlsxMeta.folderName).toBe('MSEXCEL');
    expect(xlsxMeta.zipFileName).toBe('MSEXCEL FILES.zip');

    const pptxMeta = categorizeFile('defense_slides.pptx');
    expect(pptxMeta.key).toBe('POWERPOINT');
    expect(pptxMeta.folderName).toBe('POWERPOINT');
    expect(pptxMeta.zipFileName).toBe('POWERPOINT FILES.zip');

    const pdfMeta = categorizeFile('certificate.pdf');
    expect(pdfMeta.key).toBe('PDF');
    expect(pdfMeta.folderName).toBe('PDF DOCUMENTS');
    expect(pdfMeta.zipFileName).toBe('PDF DOCUMENTS.zip');
  });

  it('categorizes programming languages into dedicated developer buckets', () => {
    const pyMeta = categorizeFile('script.py');
    expect(pyMeta.key).toBe('PYTHON');
    expect(pyMeta.folderName).toBe('PYTHON FILES');
    expect(pyMeta.zipFileName).toBe('PYTHON FILES.zip');

    const csMeta = categorizeFile('Program.cs');
    expect(csMeta.key).toBe('CSHARP');
    expect(csMeta.folderName).toBe('C SHARP FILES');
    expect(csMeta.zipFileName).toBe('C SHARP FILES.zip');

    const javaMeta = categorizeFile('Main.java');
    expect(javaMeta.key).toBe('JAVA');
    expect(javaMeta.folderName).toBe('JAVA FILES');
    expect(javaMeta.zipFileName).toBe('JAVA FILES.zip');

    const cppMeta = categorizeFile('engine.cpp');
    expect(cppMeta.key).toBe('CPP');
    expect(cppMeta.folderName).toBe('C & CPP FILES');
    expect(cppMeta.zipFileName).toBe('C & CPP FILES.zip');

    const webMeta = categorizeFile('App.tsx');
    expect(webMeta.key).toBe('WEBDEV');
    expect(webMeta.folderName).toBe('WEB DEV FILES');
    expect(webMeta.zipFileName).toBe('WEB DEV FILES.zip');
  });

  it('supports OutputMode union type in contract', () => {
    const modeA: OutputMode = 'SEPARATE_ZIPS';
    const modeB: OutputMode = 'SINGLE_ZIP';
    expect(modeA).toBe('SEPARATE_ZIPS');
    expect(modeB).toBe('SINGLE_ZIP');
  });
});
