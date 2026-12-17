import assert from 'node:assert/strict';
import { cpSync, existsSync, lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const build = resolve(import.meta.dirname, '../dist');
const site = resolve(import.meta.dirname, '../docs');
const read = (file) => readFileSync(join(build, file), 'utf8');
const index = read('index.html');
assert.match(index, /src="\/loanassay\/assets\/[^"]+\.js"/);
assert.match(index, /href="\/loanassay\/assets\/[^"]+\.css"/);
for (const [, file] of index.matchAll(/(?:href|src)="\/loanassay\/([^"]+)"/g)) {
  assert.ok(existsSync(join(build, file)), `Missing landing asset: ${file}`);
}

const { entries } = JSON.parse(read('storybook/index.json'));
for (const locale of ['english', 'bangla']) {
  assert.ok(entries[`pages-landing--${locale}`], `Missing ${locale} story`);
}
for (const file of ['storybook/index.html', 'storybook/iframe.html', 'favicon.svg']) {
  assert.ok(read(file).length > 0, `Empty file: ${file}`);
}
for (const name of ['D1-cases-queue', 'D2-case-overview-risk', 'D4-customize-metrics', 'A2-team-add-user', 'M1-bulk-upload-field-mapping']) {
  for (const base of [build, join(build, 'storybook')]) {
    assert.ok(existsSync(join(base, 'screens', name + '.png')), `Missing screen: ${name}`);
  }
}

// Only replace this project's generated Pages directory after validating both builds.
if (existsSync(site)) {
  assert.ok(lstatSync(site).isDirectory() && existsSync(join(site, '.nojekyll')), 'Unrecognized docs directory');
  rmSync(site, { recursive: true });
}
const metadata = join(build, 'storybook/project.json');
cpSync(build, site, { recursive: true, filter: (file) => file !== metadata });
writeFileSync(join(site, '.nojekyll'), '');
console.log(`Prepared docs/ with the landing page and ${Object.keys(entries).length} Storybook stories.`);
