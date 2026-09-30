// Matches the address of the current tab against the vendor domains that ship with the
// extension. Pure functions: no DOM, no browser APIs, nothing leaves the device.

const IPV4 = /^[0-9]{1,3}(\.[0-9]{1,3}){3}$/;

// The lowercase hostname of an http or https address, or null for anything that is not a
// public website address: other schemes, IP addresses, single-label names such as localhost.
export function hostFromUrl(url) {
  let u;
  try {
    u = new URL(String(url));
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.includes(':') || host.startsWith('[')) return null;
  if (IPV4.test(host)) return null;
  if (!host.includes('.')) return null;
  return host;
}

// app.procore.com gives app.procore.com, then procore.com. The last label alone never matches.
export function candidateDomains(host) {
  const labels = host.split('.');
  const out = [];
  for (let i = 0; i < labels.length - 1; i++) out.push(labels.slice(i).join('.'));
  return out;
}

export function domainIndex(records) {
  const index = new Map();
  records.forEach((r, i) => {
    for (const d of r.domains) {
      if (!index.has(d)) index.set(d, []);
      index.get(d).push(i);
    }
  });
  return index;
}

// Every record whose domain equals the host or one of its parent domains, most specific first.
export function matchHost(host, records, index = domainIndex(records)) {
  if (!host) return [];
  const seen = new Set();
  const out = [];
  for (const d of candidateDomains(host)) {
    for (const i of index.get(d) || []) {
      if (!seen.has(i)) {
        seen.add(i);
        out.push(records[i]);
      }
    }
  }
  return out;
}
