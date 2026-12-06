import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Boot Logo Splash & Header Transition Contracts', () => {
  it('renders exact "DISTRIBUTED by" and "JM Suico" attribution inside the animated opening logo crest', () => {
    const splashPath = path.resolve(process.cwd(), 'src', 'frontend', 'components', 'BootLogoSplash.tsx');
    const source = fs.readFileSync(splashPath, 'utf-8');

    expect(source).toContain('DISTRIBUTED');
    expect(source).toMatch(/>\s*by\s*</);
    expect(source).toContain('JM Suico');
    expect(source).toContain('anim-logo-crest');
    expect(source).toContain('anim-logo-distributed');
    expect(source).toContain('anim-logo-author');
    expect(source).toContain('anim-logo-sheen');
    expect(source).toContain('onDismiss');
  });

  it('connects BootLogoSplash into App.tsx with smooth phase transitions into the workspace', () => {
    const appPath = path.resolve(process.cwd(), 'src', 'frontend', 'App.tsx');
    const appSource = fs.readFileSync(appPath, 'utf-8');

    expect(appSource).toContain("import { BootLogoSplash, type BootSplashPhase } from './components/BootLogoSplash.js'");
    expect(appSource).toContain("useState<BootSplashPhase>('entering')");
    expect(appSource).toContain('<BootLogoSplash phase={bootPhase} onDismiss={dismissBootSplash} />');

    const headerPath = path.resolve(process.cwd(), 'src', 'frontend', 'components', 'TopHeader.tsx');
    const headerSource = fs.readFileSync(headerPath, 'utf-8');
    expect(headerSource).toContain('DISTRIBUTED by JM Suico');
    expect(headerSource).toContain('header-logo-emblem');
  });

  it('defines smooth GPU keyframes and prefers-reduced-motion accessibility rules in pipeline.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src', 'frontend', 'styles', 'pipeline.css');
    const css = fs.readFileSync(cssPath, 'utf-8');

    expect(css).toContain('@keyframes logoCrestFloatIn');
    expect(css).toContain('@keyframes logoDistributedConverge');
    expect(css).toContain('@keyframes logoAuthorReveal');
    expect(css).toContain('@keyframes headerEmblemSettle');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
