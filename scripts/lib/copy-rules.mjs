// Development only: the brief's copy rules as checks, plus extractors that pull the
// user-facing text out of HTML, JavaScript, JSON and Markdown files.

const EN_DASH = String.fromCharCode(0x2013);
const EM_DASH = String.fromCharCode(0x2014);

export const DISCLAIMER = 'Observed answers on stated dates, not a ranking. This is not a judgment of product quality.';
export const ENGINES = 'ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode';
export const FREE_CHECK = 'Check my company, free';
export const FREE_CHECK_NOTE = 'We ask AI engines three questions your buyers ask. No card and no account needed.';

const BANNED = [
  [/free audit/i, '"free audit"'],
  [/four engines/i, '"four engines"'],
  [/\$1,500/, '"$1,500"'],
  [/founder-led/i, '"founder-led"'],
  [/start-?up/i, '"startup"'],
  [/boutique/i, '"boutique"'],
  [/\bsolo\b/i, '"solo"'],
  [/early-stage/i, '"early-stage"'],
  [/guarantee/i, '"guaranteed"'],
  [/rank #/i, '"rank #"'],
  [/\bbest\b/i, '"best"'],
  [/\bgrade[sd]?\b/i, 'a grade'],
  [/\bscor(e|es|ed|ing)\b/i, 'a score'],
  [/\bgemini\b/i, '"Gemini"'],
];

// What we no longer sell or run. None of it may come back into the popup, the README or the store texts.
const OLD = [[/category audit/i, '"Category Audit"'], [/10-question/i, '"10-question"'], [/\(one engine\)/i, '"(one engine)"'], [/\/buy\/audit|audit\.broadcastwell\.com/i, 'an old address']];

// Returns a list of problems for one piece of user-facing text.
export function copyProblems(text) {
  const problems = [];
  const t = String(text);
  if (t.includes(EN_DASH)) problems.push('en dash');
  if (t.includes(EM_DASH)) problems.push('em dash');
  if (t.includes('--')) problems.push('double hyphen');
  for (const [re, label] of BANNED) if (re.test(t)) problems.push(`banned ${label}`);
  const unranked = t.split('not a ranking').join('');
  if (/\brank(s|ed|ing|ings)?\b/i.test(unranked)) problems.push('rank wording outside the disclaimer');
  for (const m of t.matchAll(/\$\s?[0-9][0-9,]*/g)) problems.push(`price ${m[0]}`);
  if (/Google AI(?! Overviews)(?! Mode)/.test(t)) problems.push('"Google AI" not named in full');
  if (/(?<!Google )AI (Overviews|Mode)/.test(t)) problems.push('AI Overviews or AI Mode without "Google"');
  for (const m of t.matchAll(/free\s+(\S*question\s+)?(audit|scan|tool|report|test)/gi)) problems.push(`"${m[0]}" is not our free check`);
  for (const [re, label] of OLD) if (re.test(t)) problems.push(`old offer ${label}`);
  return problems;
}

export function htmlTexts(html) {
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const texts = [];
  for (const m of body.matchAll(/\s(placeholder|aria-label|title|alt|content)="([^"]*)"/gi)) texts.push(m[2]);
  texts.push(body.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  return texts;
}

// String literals in JavaScript source, comments skipped. Template substitutions become a space.
export function jsStrings(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      let s = '';
      let depth = 0;
      while (j < src.length) {
        const d = src[j];
        if (d === '\\') { s += src[j + 1]; j += 2; continue; }
        if (c === '`' && d === '$' && src[j + 1] === '{') { depth = 1; j += 2; s += ' '; while (j < src.length && depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; } continue; }
        if (d === c) break;
        s += d;
        j++;
      }
      out.push(s);
      i = j + 1;
      continue;
    }
    i++;
  }
  return out;
}

export function jsonStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => jsonStrings(v, out));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => { out.push(k); jsonStrings(v, out); });
  return out;
}

// Markdown prose: code spans and fenced blocks are kept, since they are public too.
export function markdownTexts(md) {
  return [md];
}
