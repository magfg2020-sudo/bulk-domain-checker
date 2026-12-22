// Domain lookup logic, shared by the page and the tests.
export const MAX = 200;
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** Text + endings -> list of domains. "acme" is combined with every ending, "acme.io" is taken as it is. */
export function parse(text, endings) {
  const domains = [];
  const bad = [];
  const seen = new Set();
  for (const raw of text.split(/[\s,;]+/).filter(Boolean)) {
    let host;
    try { host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./, '').replace(/\.$/, ''); } catch { bad.push(raw); continue; }
    const labels = host.split('.');
    if (labels.some((l) => !LABEL.test(l)) || /^\d+(\.\d+){3}$/.test(host)) { bad.push(raw); continue; }
    for (const d of labels.length > 1 ? [host] : endings.map((e) => `${host}.${e}`)) if (!seen.has(d)) { seen.add(d); domains.push(d); }
  }
  return { domains, bad };
}

// Registries that answer browsers but are missing from IANA's list.
const EXTRA = { ...Object.fromEntries(['ac', 'ai', 'io', 'me', 'sh'].map((t) => [t, 'https://rdap.identitydigital.services/rdap/'])), ch: 'https://rdap.nic.ch/' };

/** IANA's list of registries -> Map(ending -> address). */
export function readRegistries(json) {
  const map = new Map(Object.entries(EXTRA));
  for (const [tlds, urls] of json.services) {
    const url = urls.find((u) => u.startsWith('https:'));
    if (url) for (const t of tlds) map.set(t.toLowerCase(), url.endsWith('/') ? url : `${url}/`);
  }
  return map;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One domain -> { domain, status: taken | free | unknown, registered, expires, note } */
export async function lookup(domain, registries, { fetchFn = fetch, retryMs = 2000 } = {}) {
  const row = { domain, status: 'unknown', registered: null, expires: null, note: '' };
  const labels = domain.split('.');
  const base = registries.get(labels.at(-1));
  if (!base) return { ...row, note: `.${labels.at(-1)} cannot be checked on this page` };
  if (labels.length > 2) return { ...row, note: 'Enter the main domain, without anything in front' };
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(retryMs * attempt);
    try {
      const res = await fetchFn(`${base}domain/${domain}`, { headers: { accept: 'application/rdap+json' }, signal: AbortSignal.timeout(15000) });
      if (res.status === 404) return { ...row, status: 'free' };
      if (res.ok) {
        const data = await res.json();
        if (data.objectClassName !== 'domain') return { ...row, note: 'The registry gave an unclear answer' };
        const date = (a) => data.events?.find((e) => e.eventAction === a)?.eventDate?.slice(0, 10) ?? null;
        return { ...row, status: 'taken', registered: date('registration'), expires: date('expiration') };
      }
      row.note = res.status === 429 ? 'The registry asks for a pause. Try again later' : `The registry answered with an error (${res.status})`;
      if (res.status < 500 && res.status !== 429) return row;
    } catch { row.note = `The .${labels.at(-1)} registry does not answer browsers`; }
  }
  return row;
}

export const toCsv = (rows) => ['domain,status,registered,expires,note', ...rows.map((r) => [r.domain, r.status, r.registered, r.expires, r.note].map((v) => (/[",\n]/.test(v ?? '') ? `"${v.replaceAll('"', '""')}"` : v ?? '')).join(','))].join('\r\n');
