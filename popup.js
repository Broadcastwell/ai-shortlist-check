// AI Shortlist Check popup. Reads the current tab's address (activeTab, only when the user
// clicks the toolbar icon), compares its hostname with the vendor domains bundled in
// data/index-2026-09.json, and shows the matching Absence Index records. Nothing is stored
// and nothing is sent anywhere.

import data from './data/index-2026-09.json' with { type: 'json' };
import { hostFromUrl, matchHost, domainIndex } from './lib/match.js';
import { figure, kOfN, nameNote, namedMost, withUtm, freeCheckUrl, search, LINKS } from './lib/format.js';

const RESULT_LIMIT = 40;
const categories = new Map(data.categories.map((c) => [c.slug, c]));
const index = domainIndex(data.records);

const $ = (id) => document.getElementById(id);
const app = $('app');
const view = $('view');
const input = $('q');
const results = $('results');
const note = $('results-note');
const check = $('check');

// Builds DOM nodes with textContent and setAttribute only; no HTML strings are ever parsed.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function external(href, text, props = {}) {
  return el('a', { href, target: '_blank', rel: 'noopener', text, ...props });
}

function measure(label, m, withScale) {
  const range = el('span', { class: 'range' });
  const point = el('span', { class: 'point' });
  range.style.left = `${m.low}%`;
  range.style.width = `${m.high - m.low}%`;
  point.style.left = `calc(${m.pct}% - 1px)`;
  const bar = el('div', { class: 'bar', 'aria-hidden': 'true' }, range, point);
  const text = figure(m);
  const lead = `${m.k} of ${m.n} valid answers`;
  return el('div', { class: 'measure' },
    el('h3', { class: 'measure-label', text: label }),
    el('p', { class: 'figure' }, el('span', { class: 'kn', text: lead }), text.slice(lead.length)),
    bar,
    withScale && el('div', { class: 'scale', 'aria-hidden': 'true' },
      el('span', { text: '0%' }), el('span', { text: '50%' }), el('span', { text: '100%' })));
}

let cardSeq = 0;
function card(r) {
  const id = `card-${++cardSeq}`;
  const others = namedMost(categories.get(r.categorySlug), r.vendorSlug);
  return el('article', { class: 'card', 'aria-labelledby': id },
    el('h2', { class: 'vendor', id, text: r.vendor }),
    el('p', { class: 'category', text: r.category }),
    measure('Named', r.named, false),
    nameNote(r) && el('p', { class: 'name-note', text: nameNote(r) }),
    measure('Vendor domain cited', r.cited, true),
    el('div', { class: 'others' },
      el('h3', { class: 'others-label', text: 'Named most in this category' }),
      el('ul', {}, others.map((o) => el('li', {},
        el('span', { class: 'who', text: o.vendor }),
        el('span', { class: 'kn', text: kOfN(o) }))))),
    external(withUtm(r.url), 'Open the full record', {
      class: 'record-link',
      'aria-label': `Open the full record for ${r.vendor}, ${r.category}`,
    }));
}

// The site travels along only where the Index does not hold it: /start then shows it in a box the reader can change.
function setFree(host) {
  check.href = freeCheckUrl(host);
}

function show(mode, ...nodes) {
  view.replaceChildren(...nodes.flat());
  document.documentElement.dataset.view = mode;
}

function matchedView(host, records) {
  setFree(null);
  const count = records.length === 1 ? 'Index record for ' : `${records.length} Index records for `;
  show('match',
    el('p', { class: 'context' }, count, el('span', { class: 'host', text: host })),
    records.map(card));
}

function absentView(host) {
  setFree(host);
  show('absent',
    el('p', { class: 'absent' },
      el('span', { class: 'host', text: host }),
      ` is not in the ${data.release.id} Absence Index (${data.release.categories} categories, ${data.release.vendors} vendors).`),
    el('p', { class: 'absent-next', text: `Is this your company? The free check below asks AI engines about it now. Or search the ${data.release.vendors} vendors above.` }));
}

function searchHome() {
  setFree(null);
  show('search',
    el('p', { class: 'browse-label', text: `Search by vendor, category or domain, or open one of the ${data.release.categories} categories.` }),
    el('div', { class: 'cats' }, data.categories.map((c) => el('button', {
      type: 'button',
      class: 'cat',
      onclick: () => { input.value = c.name; runSearch(); input.focus(); },
    }, el('span', { text: c.name }), el('span', { class: 'count', text: `${c.vendors} vendors` })))));
}

function pickedView(r) {
  setFree(null);
  show('picked', card(r));
}

// Search: a combobox with a listbox of vendors.
let base = () => {};
let hits = [];
let active = -1;

function closeResults() {
  results.hidden = true;
  results.replaceChildren();
  note.textContent = '';
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  view.hidden = false;
  hits = [];
  active = -1;
}

function setActive(i) {
  const options = results.children;
  if (!options.length) return;
  active = (i + options.length) % options.length;
  for (let j = 0; j < options.length; j++) options[j].setAttribute('aria-selected', String(j === active));
  input.setAttribute('aria-activedescendant', options[active].id);
  options[active].scrollIntoView({ block: 'nearest' });
}

function choose(i) {
  const r = hits[i];
  if (!r) return;
  input.value = r.vendor;
  closeResults();
  pickedView(r);
}

function runSearch() {
  const q = input.value.trim();
  if (!q) {
    closeResults();
    base();
    return;
  }
  const all = search(data, q);
  hits = all.slice(0, RESULT_LIMIT);
  active = -1;
  results.replaceChildren(...hits.map((r, i) => el('li', {
    id: `opt-${i}`,
    class: 'opt',
    role: 'option',
    'aria-selected': 'false',
    onmousedown: (e) => e.preventDefault(),
    onclick: () => choose(i),
    onmousemove: () => { if (active !== i) setActive(i); },
  },
  el('span', { class: 'opt-name', text: r.vendor }),
  el('span', { class: 'opt-kn', text: `Named ${kOfN(r.named)}` }),
  el('span', { class: 'opt-cat', text: r.category }))));
  if (!all.length) note.textContent = `No vendor or category matches "${q}".`;
  else if (all.length > hits.length) note.textContent = `Showing ${hits.length} of ${all.length}. Keep typing to narrow.`;
  else note.textContent = all.length === 1 ? '1 match' : `${all.length} matches`;
  results.hidden = !hits.length;
  input.setAttribute('aria-expanded', String(hits.length > 0));
  input.removeAttribute('aria-activedescendant');
  view.hidden = true;
}

input.addEventListener('input', runSearch);
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); setActive(active + 1); }
  else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); setActive(active - 1); }
  else if (e.key === 'Enter' && hits.length) { e.preventDefault(); choose(active >= 0 ? active : 0); }
  else if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; runSearch(); }
});

async function currentTabUrl() {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return '';
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return (tab && tab.url) || '';
  } catch {
    return '';
  }
}

function applyLinks() {
  $('method').href = withUtm(LINKS.method);
  $('data').href = withUtm(LINKS.data);
}

async function start() {
  applyLinks();
  const host = hostFromUrl(await currentTabUrl());
  const records = host ? matchHost(host, data.records, index) : [];
  if (records.length) base = () => matchedView(host, records);
  else if (host) base = () => absentView(host);
  else base = searchHome;
  base();
  app.hidden = false;
  if (!host) input.focus();
}

start();
