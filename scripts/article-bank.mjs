#!/usr/bin/env node
// Article bank CLI: add, list, show, next, status, date, check.
// How to use it: docs/agent/workflows/article-bank.md. Rules: scripts/article-bank-core.mjs.
// The site never imports the bank. `check` also searches out/ for bank text when out/ exists.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import matter from 'gray-matter';
import {
  DOMAINS, STATUSES, addIdea, filterIdeas, leakProbes, nextIdeas, resolveNiche, slugify, updateIdea, validateBank,
} from './article-bank-core.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANK_FILE = path.join('docs', 'planning', 'article-bank.json');
const LOCALES = ['en', 'id'];
const DEFAULT_NEXT = 3;

const USAGE = `Article bank. Data: ${BANK_FILE}

  npm run bank -- next [--count 3]
  npm run bank -- list [--niche ikan|drone|tech|${DOMAINS.join('|')}] [--status ${STATUSES.join('|')}]
  npm run bank -- show <id>
  npm run bank -- add --niche <niche> --title-en "..." --title-id "..." [--angle "..."] [--allow-similar]
  npm run bank -- date <id> YYYY-MM-DD
  npm run bank -- status <id> <status> [--group <canonicalGroup>]
  npm run bank -- check`;

function readBank(root) {
  const file = path.join(root, BANK_FILE);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read ${BANK_FILE}: ${error.message}`);
  }
}

// Writes a temporary file first, so a stopped run never leaves half a bank.
function writeBank(root, bank) {
  const file = path.join(root, BANK_FILE);
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(bank, null, 2)}\n`);
  fs.renameSync(temporary, file);
}

/** Groups the EN and ID files of each article by canonicalGroup. */
function readArticles(root) {
  const groups = new Map();
  for (const locale of LOCALES) {
    for (const domain of DOMAINS) {
      const dir = path.join(root, 'content', locale, domain);
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.mdx'))) {
        const { data } = matter(fs.readFileSync(path.join(dir, name), 'utf8'));
        const key = data.canonicalGroup;
        if (!key) throw new Error(`content/${locale}/${domain}/${name} has no canonicalGroup`);
        const group = groups.get(key) ?? { canonicalGroup: key, domain, titles: [], published: false };
        group.titles.push(String(data.title ?? ''));
        group.published ||= data.draft !== true;
        groups.set(key, group);
      }
    }
  }
  return [...groups.values()];
}

function findLeaks(root, bank) {
  const out = path.join(root, 'out');
  const probes = leakProbes(bank.ideas);
  const leaks = [];
  for (const entry of fs.readdirSync(out, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath ?? entry.path, entry.name);
    const shown = path.relative(root, file);
    if (entry.name === path.basename(BANK_FILE)) leaks.push(`${shown} is a copy of the bank`);
    if (!/\.(?:html|txt|xml|js|json)$/.test(entry.name)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const probe of probes) {
      if (text.includes(probe.text)) leaks.push(`${shown} contains the angle of "${probe.id}"`);
    }
  }
  return leaks;
}

const localToday = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

const line = (idea, today) => {
  const late = ['planned', 'drafted'].includes(idea.status) && idea.plannedDate < today ? ' (LATE)' : '';
  return `${idea.plannedDate ?? 'no date   '}${late}  ${idea.domain.padEnd(11)}  ${idea.status.padEnd(9)}  ${idea.id}\n`
    + `            ${idea.titleId}`;
};

function details(idea) {
  const rows = [
    `${idea.id}  [${idea.domain}, ${idea.status}, ${idea.plannedDate ?? 'no date'}]`,
    `EN: ${idea.titleEn}`,
    `ID: ${idea.titleId}`,
  ];
  if (idea.canonicalGroup) rows.push(`canonicalGroup: ${idea.canonicalGroup}`);
  for (const [label, key] of [['Angle', 'angle'], ['Reader', 'reader'], ['Why now', 'whyNow']]) {
    if (idea[key]) rows.push('', `${label}: ${idea[key]}`);
  }
  for (const [label, key] of [['Key points', 'keyPoints'], ['Not verified', 'unverified'], ['Randy must supply', 'ownerInput']]) {
    if (idea[key]?.length) rows.push('', `${label}:`, ...idea[key].map((text) => `  - ${text}`));
  }
  if (idea.sources?.length) {
    rows.push('', 'Sources:', ...idea.sources.map((s) => `  - [${s.checked}] ${s.title}\n    ${s.url}`));
  }
  return rows.join('\n');
}

// Each command lists its own options, so an option of another command is an error, not ignored.
const COMMANDS = {
  next: { args: 0, options: { count: { type: 'string' } } },
  list: { args: 0, options: { niche: { type: 'string' }, status: { type: 'string' } } },
  show: { args: 1, options: {} },
  add: {
    args: 0,
    options: {
      niche: { type: 'string' },
      'title-en': { type: 'string' },
      'title-id': { type: 'string' },
      angle: { type: 'string' },
      'allow-similar': { type: 'boolean' },
    },
  },
  date: { args: 2, options: {} },
  status: { args: 2, options: { group: { type: 'string' } } },
  check: { args: 0, options: {} },
};

/** Runs one command. Returns the text to print. Throws an Error with a plain message on failure. */
export function run(argv, { root = REPO_ROOT, today = localToday() } = {}) {
  const [name, ...rest] = argv;
  if (!name || name === 'help' || name === '--help') return USAGE;
  if (!Object.hasOwn(COMMANDS, name)) throw new Error(`unknown command "${name}"\n\n${USAGE}`);
  const command = COMMANDS[name];
  const { values, positionals } = parseArgs({ args: rest, options: command.options, allowPositionals: true });
  if (positionals.length !== command.args) throw new Error(`"${name}" needs ${command.args} value(s)\n\n${USAGE}`);

  const bank = readBank(root);
  const articles = readArticles(root);
  const { errors, warnings } = validateBank(bank, articles);
  if (errors.length > 0) throw new Error(`${BANK_FILE} has ${errors.length} error(s):\n${errors.map((e) => `  - ${e}`).join('\n')}`);

  const save = (next, id) => {
    writeBank(root, next);
    return line(next.ideas.find((idea) => idea.id === id), today);
  };

  switch (name) {
    case 'next': {
      const count = Number(values.count ?? DEFAULT_NEXT);
      if (!Number.isInteger(count) || count < 1) throw new Error('--count must be a whole number, 1 or more');
      return nextIdeas(bank.ideas, count).map((idea) => line(idea, today)).join('\n') || 'No planned ideas.';
    }
    case 'list': {
      if (values.status && !STATUSES.includes(values.status)) {
        throw new Error(`unknown status "${values.status}". Use one of: ${STATUSES.join(', ')}`);
      }
      const domains = values.niche ? resolveNiche(values.niche) : undefined;
      const found = filterIdeas(bank.ideas, { domains, status: values.status });
      return [...found.map((idea) => line(idea, today)), `${found.length} idea(s)`].join('\n');
    }
    case 'show': {
      const idea = bank.ideas.find((item) => item.id === positionals[0]);
      if (!idea) throw new Error(`no idea has the id "${positionals[0]}". Run: npm run bank -- list`);
      return details(idea);
    }
    case 'add': {
      for (const key of ['niche', 'title-en', 'title-id']) if (!values[key]) throw new Error(`add needs --${key}`);
      const domains = resolveNiche(values.niche);
      if (domains.length > 1) throw new Error(`"${values.niche}" is more than one domain. Use one of: ${domains.join(', ')}`);
      const idea = {
        id: slugify(values['title-en']),
        domain: domains[0],
        titleEn: values['title-en'].trim(),
        titleId: values['title-id'].trim(),
        status: 'idea',
        ...(values.angle ? { angle: values.angle } : {}),
      };
      return `Added:\n${save(addIdea(bank, idea, articles, { allowSimilar: values['allow-similar'] }), idea.id)}`;
    }
    case 'date': {
      const [id, plannedDate] = positionals;
      return `Changed:\n${save(updateIdea(bank, id, { plannedDate }, articles), id)}`;
    }
    case 'status': {
      const [id, status] = positionals;
      const changes = { status, ...(values.group ? { canonicalGroup: values.group } : {}) };
      return `Changed:\n${save(updateIdea(bank, id, changes, articles), id)}`;
    }
    default: {
      const built = fs.existsSync(path.join(root, 'out'));
      const leaks = built ? findLeaks(root, bank) : [];
      if (leaks.length > 0) throw new Error(`bank text is in the build output:\n${leaks.map((l) => `  - ${l}`).join('\n')}`);
      return [
        ...warnings.map((w) => `warning: ${w}`),
        `article bank: OK, ${bank.ideas.length} ideas, ${articles.length} articles compared, `
          + (built ? 'no bank text in out/' : 'out/ NOT checked (no build yet)'),
      ].join('\n');
    }
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(`article bank: ${error.message}`);
    process.exitCode = 1;
  }
}
