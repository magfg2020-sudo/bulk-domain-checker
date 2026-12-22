# Free bulk domain checker

Check up to 200 domain names at once in your browser: **https://magfg2020-sudo.github.io/bulk-domain-checker/**

- Free, no account, no tracking, no server.
- Answers come straight from the registries through RDAP, the official successor of WHOIS.
- Shows since when a domain is registered and when it expires.
- Says "unknown" when a registry gives no clear answer. It never guesses.
- Download the result as CSV.

Endings such as .com, .net, .org, .io, .ai, .dev, .app and .xyz work. Many country endings have no open lookup service, or do not answer browsers.

## Use the code

[`check.js`](check.js) has no dependencies and works in browsers and Node.js 20 or newer:

```js
import { lookup, readRegistries } from './check.js';

const list = await (await fetch('https://data.iana.org/rdap/dns.json')).json();
console.log(await lookup('example.com', readRegistries(list)));
// { domain: 'example.com', status: 'taken', registered: '1995-08-14', expires: '...', note: '' }
```

Run the tests with `node --test`.

## Thousands of domains, or an API

The [bulk version on Apify](https://apify.com/kindliest_comet/bulk-domain-availability-rdap) checks thousands per run, on a schedule or from your own code. It is paid: $0.50 per 1,000 domains. I make both.

## License

MIT
