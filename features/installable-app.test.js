import fs from 'node:fs';
import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';

const root = new URL('../', import.meta.url);
const publicFile = (p) => new URL(`public/${p.replace(/^\.?\//, '')}`, root);

/** The href of the page's <link rel="..."> tag. */
function linkHref(rel) {
  const html = fs.readFileSync(new URL('index.html', root), 'utf8');
  const tag = html.match(new RegExp(`<link[^>]*rel="${rel}"[^>]*>`))?.[0];
  expect(tag, `<link rel="${rel}">`).toBeDefined();
  return tag.match(/href="([^"]+)"/)[1];
}

/** Real dimensions from the PNG header, so a wrong "sizes" value is caught. */
function pngSize(file) {
  const png = fs.readFileSync(file);
  expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

runFeature('features/installable-app.feature', [
  [
    'I read the web app manifest linked from the page',
    (w) => (w.manifest = JSON.parse(fs.readFileSync(publicFile(linkHref('manifest')), 'utf8'))),
  ],
  [
    'the app is called {string}',
    (w, name) => {
      expect(w.manifest.name).toBe(name);
      expect(w.manifest.short_name).toBe(name);
    },
  ],
  ['it opens in its own window', (w) => expect(w.manifest.display).toBe('standalone')],
  [
    'it works from a subfolder such as GitHub Pages',
    (w) => {
      const base = 'https://example.org/sub/';
      const manifestUrl = `${base}manifest.webmanifest`;
      const urls = [w.manifest.start_url, w.manifest.scope, ...w.manifest.icons.map((i) => i.src)];
      for (const url of urls) expect(new URL(url, manifestUrl).href.startsWith(base), url).toBe(true);
    },
  ],
  [
    'there is a {int} pixel PNG icon for {string}',
    (w, size, purpose) => {
      const icon = w.manifest.icons.find((i) => i.sizes === `${size}x${size}` && i.purpose === purpose);
      expect(icon).toBeDefined();
      expect(icon.type).toBe('image/png');
      expect(pngSize(publicFile(icon.src))).toEqual([size, size]);
    },
  ],
  ['I read the page', () => {}],
  [
    'it links to a {int} pixel Apple touch icon',
    (w, size) => expect(pngSize(publicFile(linkHref('apple-touch-icon')))).toEqual([size, size]),
  ],
]);
