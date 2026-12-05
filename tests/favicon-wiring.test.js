import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url); // repo root (tests/..)
const PUBLIC = new URL('public/', root);

const html = readFileSync(new URL('index.html', root), 'utf8');
const publicFiles = new Set(readdirSync(PUBLIC));

function declaredHrefs() {
  return [...html.matchAll(/<link[^>]*\bhref="([^"]+)"[^>]*>/g)]
    .map((m) => m[1])
    .filter((href) => href.startsWith('/') && /\.(svg|png|ico|webmanifest)$/.test(href));
}

describe('favicon and manifest wiring', () => {
  it('declares an SVG favicon as the primary icon', () => {
    expect(html).toMatch(
      /<link[^>]*\brel="icon"[^>]*\bhref="\/favicon\.svg"[^>]*\btype="image\/svg\+xml"[^>]*\bsizes="any"/,
    );
  });

  it('orders icons SVG → PNG → ICO (browsers use the last they can decode)', () => {
    const svgIdx = html.indexOf('href="/favicon.svg"');
    const pngIdx = html.indexOf('href="/favicon-48x48.png"');
    const icoIdx = html.indexOf('href="/favicon.ico"');
    expect(svgIdx).toBeGreaterThanOrEqual(0);
    expect(pngIdx).toBeGreaterThan(svgIdx);
    expect(icoIdx).toBeGreaterThan(pngIdx);
  });

  it('declares apple-touch-icon, manifest, and theme-color', () => {
    expect(html).toMatch(/<link[^>]*\brel="apple-touch-icon"[^>]*\bhref="\/apple-touch-icon\.png"/);
    expect(html).toMatch(/<link[^>]*\brel="manifest"[^>]*\bhref="\/site\.webmanifest"/);
    expect(html).toMatch(/<meta[^>]*\bname="theme-color"[^>]*\bcontent="#6d4aff"/);
  });

  it('every icon/manifest href declared in index.html exists in public/', () => {
    const hrefs = declaredHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(publicFiles.has(href.slice(1)), `public/${href} is referenced but missing`).toBe(true);
    }
  });

  it('manifest parses, matches theme colors, and references existing 192/512 icons', () => {
    const manifest = JSON.parse(readFileSync(new URL('site.webmanifest', PUBLIC), 'utf8'));
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#6d4aff');
    expect(manifest.background_color).toBe('#0f172a');

    const bySize = Object.fromEntries(manifest.icons.map((i) => [i.sizes, i.src]));
    expect(bySize['192x192']).toBeDefined();
    expect(bySize['512x512']).toBeDefined();

    for (const icon of manifest.icons) {
      const relative = icon.src.replace(/^\.\//, '');
      expect(publicFiles.has(relative), `manifest icon ${icon.src} is missing`).toBe(true);
    }
  });
});
