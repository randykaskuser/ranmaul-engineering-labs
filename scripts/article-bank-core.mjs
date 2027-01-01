// Rules of the article bank. Pure functions only: no disk, network or console.
// The CLI is scripts/article-bank.mjs. The data is docs/planning/article-bank.json.

export const DOMAINS = ['qa', 'fpv', 'fishkeeping', 'notes'];
export const STATUSES = ['idea', 'planned', 'drafted', 'published', 'dropped'];
// How well a source was checked: the page itself, a search snippet only, or not yet.
export const CHECK_LEVELS = ['read', 'snippet', 'not-read'];

// Everyday names for the niches. "tech" covers two domains, so it works as a filter only.
const NICHE_ALIASES = {
  ikan: ['fishkeeping'],
  fish: ['fishkeeping'],
  drone: ['fpv'],
  tech: ['qa', 'notes'],
};

const TEXT_FIELDS = ['angle', 'reader', 'whyNow'];
const LIST_FIELDS = ['keyPoints', 'unverified', 'ownerInput'];
const KNOWN_FIELDS = [
  'id', 'domain', 'titleEn', 'titleId', 'status', 'plannedDate', 'canonicalGroup',
  ...TEXT_FIELDS, ...LIST_FIELDS, 'sources',
];
const SOURCE_FIELDS = ['url', 'title', 'checked'];

// An idea can be two titles. A planned article needs enough to start writing.
const NEEDS_PLAN = ['planned', 'drafted'];
const NEEDS_GROUP = ['drafted', 'published'];

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_TITLE = 160;
const MAX_TEXT = 1200;
const SIMILAR_AT = 0.6;
const STOP_WORDS = new Set(
  ('a an and are at before by do does for from how in is it its not of on or the this to what when why with you your '
    + 'apa atau bukan cara dan dari dengan di ini itu jangan kamu ke kenapa pada saat sebelum untuk yang').split(' '),
);

const isText = (v) => typeof v === 'string' && v.trim() !== '';

export function resolveNiche(name) {
  if (DOMAINS.includes(name)) return [name];
  if (Object.hasOwn(NICHE_ALIASES, name)) return NICHE_ALIASES[name];
  throw new Error(`unknown niche "${name}". Use one of: ${[...DOMAINS, ...Object.keys(NICHE_ALIASES)].join(', ')}`);
}

export function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function slugify(title) {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

const words = (text) => new Set(tokens(text).filter((w) => !STOP_WORDS.has(w)));
function tokens(text) {
  return text.normalize('NFKD').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
const normalize = (text) => tokens(text).join(' ');

export function similarity(a, b) {
  const [left, right] = [words(a), words(b)];
  if (left.size === 0 || right.size === 0) return 0;
  const shared = [...left].filter((w) => right.has(w)).length;
  return shared / (left.size + right.size - shared);
}

function compareTitles(titlesA, titlesB) {
  let result = null;
  for (const a of titlesA.filter(isText)) {
    for (const b of titlesB.filter(isText)) {
      if (normalize(a) === normalize(b)) return 'same';
      if (similarity(a, b) >= SIMILAR_AT) result = 'similar';
    }
  }
  return result;
}

const titlesOf = (idea) => [idea.titleEn, idea.titleId];

/**
 * Compares one idea with the other ideas and the existing articles.
 * articles: [{ canonicalGroup, domain, titles: string[], published: boolean }]
 * The article that the idea became (same canonicalGroup, drafted or published) is not a duplicate.
 */
export function findDuplicates(idea, otherIdeas, articles) {
  const found = [];
  for (const other of otherIdeas) {
    const match = idea.id === other.id ? 'same' : compareTitles(titlesOf(idea), titlesOf(other));
    if (match) found.push({ match, kind: 'idea', name: other.id });
  }
  for (const article of articles) {
    if (NEEDS_GROUP.includes(idea.status) && idea.canonicalGroup === article.canonicalGroup) continue;
    const match = idea.id === article.canonicalGroup ? 'same' : compareTitles(titlesOf(idea), article.titles);
    if (match) found.push({ match, kind: 'article', name: article.canonicalGroup });
  }
  return found;
}

function validateSource(source, at) {
  if (source === null || typeof source !== 'object' || Array.isArray(source)) return [`${at} must be an object`];
  const errors = Object.keys(source)
    .filter((key) => !SOURCE_FIELDS.includes(key))
    .map((key) => `${at} has an unknown field "${key}"`);
  let url = null;
  try {
    url = new URL(source.url);
  } catch {
    // Reported below.
  }
  if (url?.protocol !== 'https:') errors.push(`${at}.url must be a full https:// address`);
  if (!isText(source.title)) errors.push(`${at}.title is missing`);
  if (!CHECK_LEVELS.includes(source.checked)) errors.push(`${at}.checked must be one of: ${CHECK_LEVELS.join(', ')}`);
  return errors;
}

/** Checks one idea on its own. Returns a list of messages, empty when the idea is valid. */
export function validateIdea(idea) {
  if (idea === null || typeof idea !== 'object' || Array.isArray(idea)) return ['an idea must be an object'];
  const errors = [];
  for (const key of Object.keys(idea)) {
    if (!KNOWN_FIELDS.includes(key)) errors.push(`unknown field "${key}"`);
  }
  if (!isText(idea.id) || !KEBAB.test(idea.id)) errors.push('id must be lowercase words joined by hyphens');
  if (!DOMAINS.includes(idea.domain)) errors.push(`domain must be one of: ${DOMAINS.join(', ')}`);
  if (!STATUSES.includes(idea.status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  for (const key of ['titleEn', 'titleId']) {
    if (!isText(idea[key])) errors.push(`${key} is missing`);
    else if (idea[key].length > MAX_TITLE) errors.push(`${key} is longer than ${MAX_TITLE} characters`);
  }
  for (const key of TEXT_FIELDS) {
    if (idea[key] === undefined) continue;
    if (!isText(idea[key])) errors.push(`${key} must be text`);
    else if (idea[key].length > MAX_TEXT) errors.push(`${key} is longer than ${MAX_TEXT} characters`);
  }
  for (const key of LIST_FIELDS) {
    if (idea[key] !== undefined && !(Array.isArray(idea[key]) && idea[key].every(isText))) {
      errors.push(`${key} must be a list of texts`);
    }
  }
  if (idea.sources !== undefined) {
    if (!Array.isArray(idea.sources)) errors.push('sources must be a list');
    else errors.push(...idea.sources.flatMap((source, i) => validateSource(source, `sources[${i}]`)));
  }
  if (idea.plannedDate !== undefined && !isRealDate(idea.plannedDate)) {
    errors.push('plannedDate must be a real date in the form YYYY-MM-DD');
  }
  if (idea.canonicalGroup !== undefined && !(isText(idea.canonicalGroup) && KEBAB.test(idea.canonicalGroup))) {
    errors.push('canonicalGroup must be lowercase words joined by hyphens');
  }
  if (NEEDS_PLAN.includes(idea.status)) {
    for (const key of ['plannedDate', ...TEXT_FIELDS]) {
      if (idea[key] === undefined) errors.push(`status "${idea.status}" needs ${key}`);
    }
    for (const key of ['keyPoints', 'sources']) {
      if (!idea[key]?.length) errors.push(`status "${idea.status}" needs at least one entry in ${key}`);
    }
  }
  if (NEEDS_GROUP.includes(idea.status) && idea.canonicalGroup === undefined) {
    errors.push(`status "${idea.status}" needs canonicalGroup`);
  }
  return errors;
}

/**
 * Checks the whole bank. Errors stop every write and fail CI.
 * A match with an existing article is a warning here, because a Notion sync can add
 * the article before anyone updates the bank. `add` rejects the same match.
 */
export function validateBank(bank, articles) {
  if (bank === null || typeof bank !== 'object' || !Array.isArray(bank.ideas)) {
    return { errors: ['the bank must be an object with an "ideas" list'], warnings: [] };
  }
  const errors = Object.keys(bank)
    .filter((key) => key !== 'ideas')
    .map((key) => `unknown field "${key}" at the top of the bank`);
  const warnings = [];

  bank.ideas.forEach((idea, i) => {
    const name = isText(idea?.id) ? idea.id : `ideas[${i}]`;
    const own = validateIdea(idea);
    errors.push(...own.map((message) => `${name}: ${message}`));
    if (own.length > 0) return;

    const earlier = bank.ideas.slice(0, i).filter((other) => other !== null && typeof other === 'object');
    for (const dup of findDuplicates(idea, earlier, articles)) {
      if (dup.kind === 'idea' && dup.match === 'same') errors.push(`${name}: same id or title as the idea "${dup.name}"`);
      else if (dup.kind === 'idea') warnings.push(`${name}: looks like the idea "${dup.name}"`);
      else if (idea.status !== 'dropped') {
        warnings.push(`${name}: looks like the article "${dup.name}". If it is the same one, set its status to published`);
      }
    }
    if (idea.canonicalGroup && earlier.some((other) => other.canonicalGroup === idea.canonicalGroup)) {
      errors.push(`${name}: canonicalGroup "${idea.canonicalGroup}" is used twice`);
    }
    if (idea.status === 'published'
      && !articles.some((a) => a.published && a.canonicalGroup === idea.canonicalGroup)) {
      errors.push(`${name}: no published article has canonicalGroup "${idea.canonicalGroup}"`);
    }
  });
  return { errors, warnings };
}

/** Returns a new bank with the idea added. Throws when the idea is invalid or a duplicate. */
export function addIdea(bank, idea, articles, { allowSimilar = false } = {}) {
  const errors = validateIdea(idea);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  const blocking = findDuplicates(idea, bank.ideas, articles).filter((d) => d.match === 'same' || !allowSimilar);
  if (blocking.length > 0) {
    const lines = blocking.map((d) => `${d.match === 'same' ? 'same as' : 'looks like'} the ${d.kind} "${d.name}"`);
    if (blocking.every((d) => d.match === 'similar')) lines.push('If the angle is different, add --allow-similar');
    throw new Error(lines.join('\n'));
  }
  return { ...bank, ideas: [...bank.ideas, idea] };
}

/** Returns a new bank with some fields of one idea changed. Throws when the result is invalid. */
export function updateIdea(bank, id, changes, articles) {
  if (!bank.ideas.some((idea) => idea.id === id)) throw new Error(`no idea has the id "${id}". Run: npm run bank -- list`);
  const next = { ...bank, ideas: bank.ideas.map((idea) => (idea.id === id ? { ...idea, ...changes } : idea)) };
  const { errors } = validateBank(next, articles);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return next;
}

export function filterIdeas(ideas, { domains, status } = {}) {
  return ideas.filter((idea) => (!domains || domains.includes(idea.domain)) && (!status || idea.status === status));
}

/** Planned and drafted ideas, earliest date first. Late ones stay in the list. */
export function nextIdeas(ideas, count) {
  return ideas
    .filter((idea) => NEEDS_PLAN.includes(idea.status))
    .sort((a, b) => a.plannedDate.localeCompare(b.plannedDate) || a.id.localeCompare(b.id))
    .slice(0, count);
}

/**
 * Texts that must never be in the build output. The angle is an internal note, so it cannot
 * also be article text, unlike a title. Each probe is the longest part of the angle
 * without characters that HTML or JSON escape.
 */
export function leakProbes(ideas) {
  return ideas.filter((idea) => isText(idea.angle)).map((idea) => ({
    id: idea.id,
    text: idea.angle.split(/["'&<>\\\n]/).sort((a, b) => b.length - a.length)[0].trim(),
  })).filter((probe) => probe.text.length >= 20);
}
