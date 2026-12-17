import assert from 'node:assert/strict';
import { cpSync, existsSync, lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const build = resolve(import.meta.dirname, '../dist');
const site = resolve(import.meta.dirname, '../docs');
const read = (file) => readFileSync(join(build, file), 'utf8');
const demo = read('demo/index.html').replaceAll('&#39;', "'");
assert.match(demo, /connect-src 'none'/);
assert.match(demo, /form-action 'none'/);
const industryPages = ['document-intake', 'policy-training', 'brand-voice'].map((slug) =>
  read('industries/' + slug + '/index.html'),
);
for (const index of [read('index.html'), demo, ...industryPages]) {
  assert.match(index, /src="\/loanassay\/assets\/[^"]+\.js"/);
  assert.match(index, /href="\/loanassay\/assets\/[^"]+\.css"/);
  for (const [, file] of index.matchAll(/(?:href|src)="\/loanassay\/([^"]+)"/g)) {
    assert.ok(existsSync(join(build, file)), `Missing Pages asset: ${file}`);
    if (file.endsWith('.js')) assert.doesNotMatch(read(file), /X-LoanAssay|\/api\/(login|sso|submit)/);
  }
}

const { entries } = JSON.parse(read('storybook/index.json'));
for (const locale of ['english', 'bangla']) {
  assert.ok(entries[`pages-landing--${locale}`], `Missing ${locale} story`);
}
for (const family of ['retail-file-checks', 'components-solutions', 'pages-industries']) {
  assert.ok(
    Object.keys(entries).some((key) => key.startsWith(family + '--')),
    'Missing story family ' + family,
  );
}
for (const file of ['storybook/index.html', 'storybook/iframe.html', 'favicon.svg']) {
  assert.ok(read(file).length > 0, `Empty file: ${file}`);
}
for (const name of [
  'R3-get-app-and-export',
  'R4-upload-export',
  'R6-offer',
  'D1-cases-queue',
  'D2-case-overview-risk',
  'D4-customize-metrics',
  'A2-team-add-user',
  'M1-bulk-upload-field-mapping',
]) {
  for (const base of [build, join(build, 'storybook')]) {
    assert.ok(existsSync(join(base, 'screens', name + '.png')), `Missing screen: ${name}`);
  }
}

// Only replace this project's generated Pages directory after validating both builds.
if (existsSync(site)) {
  assert.ok(
    lstatSync(site).isDirectory() && existsSync(join(site, '.nojekyll')),
    'Unrecognized docs directory',
  );
  rmSync(site, { recursive: true });
}
const metadata = join(build, 'storybook/project.json');
cpSync(build, site, { recursive: true, filter: (file) => file !== metadata });
writeFileSync(join(site, '.nojekyll'), '');
console.log(
  `Prepared docs/ with the landing page, interactive demo and ${Object.keys(entries).length} Storybook stories.`,
);
