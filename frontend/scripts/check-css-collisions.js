#!/usr/bin/env node
/**
 * npm run check:css
 *
 * styles.css and auth.css are GLOBAL: a class name defined there also styles any element with the same class name in
 * ANY component (Angular's style scoping does not protect against global rules). That is how a ".paper" of the login
 * artwork once squashed the cover letter into a 210 x 270 box.
 *
 * This script lists class names that appear in BOTH the global CSS and a component's CSS. Names on the ALLOWED list
 * are reviewed and fine. Any NEW overlap fails the check: rename the component class (e.g. prefix it) — or, if it is
 * on purpose (a shared design-system class), add it to ALLOWED below.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');

/** reviewed overlaps: shared design-system classes, or only used in compound selectors (".tabs > .active") */
const ALLOWED = new Set([
  'active', 'bar', 'card-title', 'disabled', 'dot', 'field-input', 'grid-2',
  'nav-item', 'side-nav', 'tabs', 'toolbar',
]);

const classesIn = (css) => {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const found = new Set();
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const c of m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)) found.add(c[1]);
  return found;
};

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

const globalClasses = new Set(['styles.css', 'auth.css'].flatMap((f) => [...classesIn(fs.readFileSync(path.join(SRC, f), 'utf8'))]));

const overlaps = new Map();   // class -> files
const note = (cls, file) => { if (globalClasses.has(cls)) overlaps.set(cls, [...(overlaps.get(cls) ?? []), path.relative(SRC, file)]); };

for (const file of walk(path.join(SRC, 'app'))) {
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.css')) classesIn(text).forEach((c) => note(c, file));
  if (file.endsWith('.ts')) for (const m of text.matchAll(/styles:\s*\[`([\s\S]*?)`\]/g)) classesIn(m[1]).forEach((c) => note(c, file));
}

const fresh = [...overlaps].filter(([cls]) => !ALLOWED.has(cls));
if (fresh.length) {
  console.error('\n✖ These class names exist in the GLOBAL css (styles.css / auth.css) and in component css:\n');
  fresh.forEach(([cls, files]) => console.error(`  .${cls}   (component: ${[...new Set(files)].join(', ')})`));
  console.error('\n  Global rules leak into these components. Rename the component class (e.g. prefix it), or add the name to ALLOWED in scripts/check-css-collisions.js if it is on purpose.\n');
  process.exit(1);
}
console.log(`✔ no unexpected class-name overlaps between global and component css (${overlaps.size} reviewed overlaps)`);
