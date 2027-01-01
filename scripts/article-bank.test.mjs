// Tests for the article bank. Run: npm run bank:test. Uses temporary folders, never the real bank.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { run } from './article-bank.mjs';
import { findDuplicates, isRealDate, nextIdeas, validateBank, validateIdea } from './article-bank-core.mjs';

const ARTICLE = {
  canonicalGroup: 'qa-retry', domain: 'qa', titles: ['A Retry That Passes Is Not a Pass'], published: true,
};

const idea = (changes = {}) => ({
  id: 'air-gap', domain: 'fishkeeping', titleEn: 'Leave an Air Gap', titleId: 'Sisakan Celah Udara', status: 'idea', ...changes,
});
const planned = (changes = {}) => idea({
  status: 'planned',
  plannedDate: '2027-01-10',
  angle: 'The lid must stop the jump and keep the humid air above the water.',
  reader: 'Snakehead keepers',
  whyNow: 'A reason',
  keyPoints: ['One point'],
  sources: [{ url: 'https://example.com/a', title: 'A', checked: 'read' }],
  ...changes,
});

function makeRepo(t, ideas = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'article-bank-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write('docs/planning/article-bank.json', JSON.stringify({ ideas }));
  write('content/en/qa/retry.mdx', `---\ntitle: "${ARTICLE.titles[0]}"\ncanonicalGroup: "qa-retry"\ndraft: false\n---\nText\n`);
  const options = { root, today: '2027-01-15' };
  return {
    write,
    cli: (...argv) => run(argv, options),
    bank: () => JSON.parse(fs.readFileSync(path.join(root, 'docs/planning/article-bank.json'), 'utf8')),
  };
}

test('a short idea and a full plan are valid', () => {
  assert.deepEqual(validateIdea(idea()), []);
  assert.deepEqual(validateIdea(planned()), []);
});

test('bad data is rejected with the field name', () => {
  const cases = [
    [idea({ domain: 'cooking' }), /domain/],
    [idea({ status: 'done' }), /status/],
    [idea({ titleId: ' ' }), /titleId/],
    [idea({ titleEn: 'x'.repeat(161) }), /titleEn is longer/],
    [idea({ id: 'Not OK' }), /id must/],
    [idea({ colour: 'red' }), /unknown field "colour"/],
    [idea({ plannedDate: '2027-02-30' }), /plannedDate/],
    [idea({ keyPoints: 'one' }), /keyPoints/],
    [planned({ sources: [{ url: 'javascript:alert(1)', title: 'A', checked: 'read' }] }), /https/],
    [planned({ sources: [{ url: 'https://example.com', title: 'A', checked: 'yes' }] }), /checked/],
    [planned({ sources: [] }), /sources/],
    [planned({ plannedDate: undefined }), /plannedDate/],
    [planned({ status: 'drafted' }), /canonicalGroup/],
  ];
  for (const [bad, message] of cases) assert.match(validateIdea(bad).join('\n'), message);
});

test('a broken entry is reported and does not crash the check', () => {
  for (const entry of [null, 'text', []]) {
    assert.equal(validateBank({ ideas: [entry, idea()] }, []).errors.length, 1);
  }
  assert.equal(validateBank([], []).errors.length, 1);
});

test('dates are real calendar dates', () => {
  assert.equal(isRealDate('2028-02-29'), true);
  for (const bad of ['2027-02-29', '2027-1-5', 'soon', '', undefined]) assert.equal(isRealDate(bad), false);
});

test('duplicates: same title, same id, similar title, and no false match', () => {
  const twin = idea({ id: 'other', titleEn: 'leave an AIR gap!' });
  assert.match(validateBank({ ideas: [idea(), twin] }, []).errors.join(), /same id or title/);
  assert.match(validateBank({ ideas: [idea(), idea({ titleEn: 'X', titleId: 'Y' })] }, []).errors.join(), /same id or title/);
  const similar = idea({ id: 'retry', titleEn: 'A Retry That Passes Is No Pass', titleId: 'Z' });
  assert.equal(findDuplicates(similar, [], [ARTICLE])[0].match, 'similar');
  assert.deepEqual(findDuplicates(idea(), [], [ARTICLE]), []);
});

test('published needs a real article, and that article is not a duplicate', () => {
  const done = planned({ status: 'published', canonicalGroup: 'qa-retry', titleEn: ARTICLE.titles[0] });
  assert.deepEqual(validateBank({ ideas: [done] }, [ARTICLE]), { errors: [], warnings: [] });
  assert.match(validateBank({ ideas: [done] }, []).errors.join(), /no published article/);
  assert.match(validateBank({ ideas: [done] }, [{ ...ARTICLE, published: false }]).errors.join(), /no published article/);
});

test('an article that arrives before the bank is updated gives a warning, not an error', () => {
  const result = validateBank({ ideas: [planned({ titleEn: ARTICLE.titles[0] })] }, [ARTICLE]);
  assert.deepEqual(result.errors, []);
  assert.match(result.warnings.join(), /qa-retry/);
});

test('next sorts by date, keeps late ideas and skips the other statuses', () => {
  const ideas = [planned({ id: 'b', plannedDate: '2027-02-01' }), idea({ id: 'c' }), planned({ id: 'a' })];
  assert.deepEqual(nextIdeas(ideas, 5).map((i) => i.id), ['a', 'b']);
  assert.equal(nextIdeas(ideas, 1).length, 1);
});

test('CLI: add, list, date, status and next change the file', (t) => {
  const repo = makeRepo(t, [planned()]);
  repo.cli('add', '--niche', 'drone', '--title-en', "Don't Fly Yet", '--title-id', 'Jangan Terbang Dulu');
  assert.equal(repo.bank().ideas[1].id, 'dont-fly-yet');
  assert.equal(repo.bank().ideas[1].domain, 'fpv');
  assert.match(repo.cli('list', '--niche', 'drone'), /dont-fly-yet[\s\S]*1 idea/);
  assert.match(repo.cli('list', '--niche', 'tech'), /0 idea/);
  assert.match(repo.cli('list', '--status', 'planned'), /air-gap[\s\S]*1 idea/);
  assert.match(repo.cli('next'), /LATE/);
  repo.cli('date', 'air-gap', '2027-02-01');
  assert.doesNotMatch(repo.cli('next'), /LATE/);
  repo.cli('status', 'air-gap', 'drafted', '--group', 'fishkeeping-air-gap');
  assert.equal(repo.bank().ideas[0].canonicalGroup, 'fishkeeping-air-gap');
  assert.match(repo.cli('show', 'air-gap'), /\[read\] A/);
});

test('CLI: a rejected command leaves the file unchanged', (t) => {
  const repo = makeRepo(t, [idea()]);
  const before = repo.bank();
  const add = (en, ...rest) => () => repo.cli('add', '--niche', 'qa', '--title-en', en, '--title-id', 'Judul', ...rest);
  assert.throws(add(ARTICLE.titles[0]), /same as the article "qa-retry"/);
  assert.throws(add(ARTICLE.titles[0], '--allow-similar'), /same as the article/);
  assert.throws(add('A Retry That Passes Is No Pass'), /--allow-similar/);
  assert.throws(add('???'), /id must/);
  assert.throws(() => repo.cli('add', '--niche', 'tech', '--title-en', 'A', '--title-id', 'B'), /more than one domain/);
  assert.throws(() => repo.cli('add', '--niche', 'toString', '--title-en', 'A', '--title-id', 'B'), /unknown niche/);
  assert.throws(() => repo.cli('status', 'air-gap', 'planned'), /needs plannedDate/);
  assert.throws(() => repo.cli('status', 'air-gap', 'finished'), /status must/);
  assert.throws(() => repo.cli('date', 'air-gap', '2027-13-01'), /plannedDate/);
  assert.throws(() => repo.cli('date', 'missing', '2027-01-01'), /no idea has the id/);
  assert.throws(() => repo.cli('list', '--stauts', 'idea'), /stauts/);
  assert.throws(() => repo.cli('next', '--count', '0'), /--count/);
  assert.throws(() => repo.cli('constructor'), /unknown command/);
  assert.deepEqual(repo.bank(), before);
});

test('CLI: --allow-similar accepts a similar title', (t) => {
  const repo = makeRepo(t);
  repo.cli('add', '--niche', 'qa', '--title-en', 'A Retry That Passes Is No Pass', '--title-id', 'Judul', '--allow-similar');
  assert.equal(repo.bank().ideas.length, 1);
});

test('CLI: check fails on broken JSON, on bad data and on bank text in out/', (t) => {
  const repo = makeRepo(t, [planned()]);
  assert.match(repo.cli('check'), /out\/ NOT checked/);
  repo.write('out/en.html', '<p>Public page</p>');
  assert.match(repo.cli('check'), /no bank text in out/);
  repo.write('out/en.html', `<p>${planned().angle}</p>`);
  assert.throws(() => repo.cli('check'), /out[\\/]en\.html contains the angle of "air-gap"/);
  repo.write('out/en.html', '');
  repo.write('out/data/article-bank.json', '{}');
  assert.throws(() => repo.cli('check'), /copy of the bank/);
  repo.write('docs/planning/article-bank.json', JSON.stringify({ ideas: [idea({ domain: 'x' })] }));
  assert.throws(() => repo.cli('check'), /domain must/);
  repo.write('docs/planning/article-bank.json', '{');
  assert.throws(() => repo.cli('check'), /cannot read/);
});
