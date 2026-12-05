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
    expect(html).toMatch(/<meta[^>]*\bname="theme-color"[^>]*\bcontent="#10192c"/);
    expect(html).toMatch(/<meta[^>]*\bname="color-scheme"[^>]*\bcontent="dark"/);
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
    expect(manifest.theme_color).toBe(manifest.background_color);

    // Theme color is dark (relative luminance < 0.05); matches app surface,
    // not a bright band floating above the slate-900 shell.
    const relativeLuminance = (hex) => {
      const c = hex.replace('#', '');
      const rgb = c.length === 3 ? c.split('').map((d) => d + d) : (c.match(/../g) ?? []);
      const v = rgb.map((x) => {
        const n = parseInt(x, 16) / 255;
        return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    expect(relativeLuminance(manifest.theme_color)).toBeLessThan(0.05);

    // theme-color meta and manifest.theme_color stay in sync as one value.
    const themeMatch = html.match(/<meta[^>]*\bname="theme-color"[^>]*\bcontent="#([0-9a-fA-F]+)"/);
    expect(themeMatch).toBeTruthy();
    const [, themeMetaHex] = themeMatch ?? [];
    expect(themeMetaHex).toBe(manifest.theme_color.slice(1));

    const bySize = Object.fromEntries(manifest.icons.map((i) => [i.sizes, i.src]));
    expect(bySize['192x192']).toBeDefined();
    expect(bySize['512x512']).toBeDefined();

    for (const icon of manifest.icons) {
      const relative = icon.src.replace(/^\.\//, '');
      expect(publicFiles.has(relative), `manifest icon ${icon.src} is missing`).toBe(true);
    }
  });
});
