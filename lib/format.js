// Figures, links and search for the popup. Pure functions: no DOM, no browser APIs.

const Z95 = 1.959963984540054;

export function round1(x) {
  return Math.round(x * 10 + Number.EPSILON * 10) / 10;
}

// Wilson score interval, in percent.
export function wilson(k, n, z = Z95) {
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    low: k === 0 ? 0 : Math.max(0, centre - half) * 100,
    high: k === n ? 100 : Math.min(1, centre + half) * 100,
  };
}

const one = (x) => x.toFixed(1);

// The Index's published format, for example
// "109 of 150 valid answers, 72.7% (Wilson 95% interval 65.0% to 79.2%)".
export function figure(m) {
  return `${m.k} of ${m.n} valid answers, ${one(m.pct)}% (Wilson 95% interval ${one(m.low)}% to ${one(m.high)}%)`;
}

export function kOfN(m) {
  return `${m.k} of ${m.n}`;
}

// Vendors whose name is also an ordinary word: in how many answers the name itself stands, as the app's /who-ai-names writes and counts it. The published rule counts such a name
// only beside a word such as software, or with the vendor's website as a source, so its count is a minimum. Counted on 22 December
// 2026 from the answers of the 2026-09 release (DOI 10.5281/zenodo.22907695). The published counts stay as they are.
export const NAME_STANDS = {
  'monday-com/project-management': ['monday.com', 92],
  'notion/project-management': ['Notion', 29],
  'jobber/field-service-management': ['Jobber', 108],
  'mews/hotel-property-management': ['Mews', 107],
  'oracle-opera-cloud/hotel-property-management': ['OPERA', 57],
  'shepherd/veterinary-practice-management': ['Shepherd', 84],
  'instinct/veterinary-practice-management': ['Instinct', 48],
  'blend/loan-origination-software': ['Blend', 48],
  'rent-manager/residential-property-management': ['Rent Manager', 41],
  'avail/residential-property-management': ['Avail', 23],
  'oryx-dental/dental-practice-management': ['Oryx', 20],
  'leap-legal-software/legal-practice-management': ['LEAP', 12],
  'close/crm': ['Close', 18],
  'copper/crm': ['Copper', 10],
};

// Seven counts hold answers that use the vendor's other name for something else. Every such answer was read (22 December 2026).
export const OTHER_MEANING = {
  'curve-dental/dental-practice-management': [20, 115, 'use curve as an ordinary word'],
  'ideal-computer-systems/dealership-management-systems': [17, 22, 'use ideal as an ordinary word'],
  'calyx/loan-origination-software': [5, 31, 'use path as an ordinary word'],
  'rms-cloud/hotel-property-management': [10, 35, 'use RMS for a revenue management system'],
  'foundation-software/construction-project-management': [10, 11, 'mean something else by foundation'],
  'trimble-viewpoint/construction-project-management': [1, 11, 'uses spectrum as an ordinary word'],
  'covetrus-pulse/veterinary-practice-management': [1, 45, "means another company's product called PULSE"],
};

export function nameNote(r) {
  const other = OTHER_MEANING[`${r.vendorSlug}/${r.categorySlug}`];
  if (other) return `${other[0]} of these ${other[1]} answers ${other[2]}.`;
  const found = NAME_STANDS[`${r.vendorSlug}/${r.categorySlug}`];
  if (!found) return '';
  const [name, stands] = found;
  return `The name ${name} stands in ${stands} of the ${r.named.n} answers. Our published rule counts ${r.named.k} of them. The name can also be an ordinary word, so an answer counts only where a word such as software stands near it, or where the company's website is a source.`;
}

// Three other vendors named most in the category, in the Index's own order.
export function namedMost(category, vendorSlug, count = 3) {
  return category.named.filter((v) => v.vendorSlug !== vendorSlug).slice(0, count);
}

export const UTM = {
  utm_source: 'chrome_extension',
  utm_medium: 'extension',
  utm_campaign: 'ai_shortlist_check',
};

export function withUtm(url) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(UTM)) u.searchParams.set(k, v);
  return u.toString();
}

export const LINKS = {
  freeCheck: 'https://app.broadcastwell.com/start',
  method: 'https://index.broadcastwell.com/method',
  data: 'https://index.broadcastwell.com/releases/2026-09/',
};

export function freeCheckUrl(host) {
  const u = new URL(LINKS.freeCheck);
  if (host) u.searchParams.set('site', host);
  return withUtm(u.toString());
}

export function normalize(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Type-ahead over vendor names, categories and domains. Every query word must start a word
// in the vendor name, the category name or the domain. Vendor-name hits come first, then
// category hits in the Index's own order. A query that is exactly a category name lists that
// category in the Index's own order.
export function search(data, query) {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const exact = data.categories.find((c) => normalize(c.name) === words.join(' '));
  if (exact) {
    const bySlug = new Map(data.records.filter((r) => r.categorySlug === exact.slug).map((r) => [r.vendorSlug, r]));
    return exact.named.map((v) => bySlug.get(v.vendorSlug));
  }
  const rank = new Map();
  data.categories.forEach((c) => c.named.forEach((v, i) => rank.set(`${v.vendorSlug}/${c.slug}`, i)));
  const hits = [];
  for (const r of data.records) {
    const name = normalize(r.vendor).split(' ');
    const all = name.concat(normalize(r.category).split(' '), normalize(r.domains.join(' ')).split(' '));
    if (!words.every((w) => all.some((t) => t.startsWith(w)))) continue;
    const q = words.join(' ');
    let score = 3;
    if (normalize(r.vendor).startsWith(q)) score = 0;
    else if (words.every((w) => name.some((t) => t.startsWith(w)))) score = 1;
    else if (r.domains.some((d) => normalize(d).startsWith(q))) score = 2;
    hits.push({ r, score, rank: rank.get(`${r.vendorSlug}/${r.categorySlug}`) });
  }
  hits.sort((a, b) => a.score - b.score
    || (a.score === 3 ? a.r.category.localeCompare(b.r.category, 'en') || a.rank - b.rank : a.r.vendor.localeCompare(b.r.vendor, 'en')));
  return hits.map((h) => h.r);
}
