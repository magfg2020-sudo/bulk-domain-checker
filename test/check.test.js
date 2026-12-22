import test from 'node:test';
import assert from 'node:assert/strict';
import { lookup, parse, readRegistries, toCsv } from '../check.js';
const reg = readRegistries({ services: [[['com', 'net'], ['http://x/', 'https://r.test/v1']], [['org'], ['https://o.test/']]] });
const ans = (status, body) => async () => new Response(body ? JSON.stringify(body) : null, { status });
test('parse', () => {
  assert.deepEqual(parse('acme, Foo.IO https://www.bar.com/x\nacme -bad 1.2.3.4 a_b', ['com', 'net']), { domains: ['acme.com', 'acme.net', 'foo.io', 'bar.com'], bad: ['-bad', '1.2.3.4', 'a_b'] });
  assert.equal(parse('münchen', ['de']).domains[0], 'xn--mnchen-3ya.de');
});
test('registries', () => assert.deepEqual([reg.get('net'), reg.get('org'), reg.get('io')], ['https://r.test/v1/', 'https://o.test/', 'https://rdap.identitydigital.services/rdap/']));
test('taken and free', async () => {
  const r = await lookup('a.com', reg, { fetchFn: ans(200, { objectClassName: 'domain', events: [{ eventAction: 'registration', eventDate: '1997-09-15T04:00:00Z' }, { eventAction: 'expiration', eventDate: '2028-09-14T04:00:00Z' }] }) });
  assert.deepEqual([r.status, r.registered, r.expires], ['taken', '1997-09-15', '2028-09-14']);
  assert.equal((await lookup('a.com', reg, { fetchFn: ans(404) })).status, 'free');
});
test('never says free when unsure', async () => {
  for (const f of [ans(429), ans(500), ans(403), ans(200, { errorCode: 1 }), async () => { throw new TypeError('x'); }]) assert.equal((await lookup('a.com', reg, { fetchFn: f, retryMs: 1 })).status, 'unknown');
  assert.match((await lookup('a.zz', reg)).note, /cannot be checked/);
  assert.match((await lookup('b.a.com', reg)).note, /main domain/);
});
test('csv', () => assert.equal(toCsv([{ domain: 'a.com', status: 'free', registered: null, expires: null, note: 'x, y' }]), 'domain,status,registered,expires,note\r\na.com,free,,,"x, y"'));
