# DNS moved to Cloudflare, 2026-12-04

> **Update, 2026-12-24: Ezoic was dropped and AdSense restored.** The
> `/ads.txt` Redirect Rule described below is **disabled**, not deleted, so
> `/ads.txt` is served from this repo again and AdSense reads the publisher
> line rather than Ezoic's sellers. Re-enabling it is one toggle in the
> Cloudflare dashboard if Ezoic ever comes back. Everything else here still
> holds: DNS is on Cloudflare, hosting is still GitHub Pages, the apex stays
> proxied, and the mail records are unchanged. The reason the move happened is
> now historical, but the zone snapshot and the Dynadot mail-record trap below
> are the parts worth keeping.

Hosting did not move. GitHub Pages still builds and serves the site. Only the
nameservers changed, and the apex is now proxied through Cloudflare so that
edge rules apply. `docs/migrate-to-cloudflare.md` describes a different and
still-unfinished job: moving the hosting itself to Cloudflare Pages.

## Why

Ezoic will not verify an ads.txt by reading it. It requires `/ads.txt` to
return an HTTP redirect to its Ads.txt Manager, and checks for the redirect
itself. GitHub Pages cannot issue one: Astro's `redirects` emit a meta refresh,
and an ads.txt crawler reads bytes, not HTML. Serving Ezoic's exact seller
lines inline was tried first and refused by their checker, twice.

A redirect therefore needed something in front of GitHub Pages, and that meant
moving DNS.

## State now

| | |
|---|---|
| Registrar | Dynadot (unchanged) |
| Nameservers | `alec.ns.cloudflare.com`, `kehlani.ns.cloudflare.com` |
| Zone | bleepboard.com, Cloudflare Free |
| Origin | GitHub Pages, unchanged |
| SSL mode | **Full** |
| Apex + www | **Proxied** (required for Redirect Rules to fire) |
| Everything else | DNS only |

Redirect Rule, 1 of 10 used (**disabled since 2026-12-24**):

```
http.request.uri.path eq "/ads.txt"
  -> 301 https://srv.adstxtmanager.com/19390/bleepboard.com
```

## The trap that nearly broke mail

Dynadot's DNS panel showed only four A records, two verification TXTs and the
www CNAME. **The MX, SPF, DKIM and DMARC records were not in it.** Dynadot
injects them automatically because email forwarding is enabled on the domain,
so they exist in DNS and are invisible in the editor.

Copying what Dynadot displayed would have dropped all four and killed
`dmca@bleepboard.com`, which is the takedown route on `/dmca/` and on every
sound page. It had already been dead once before, for weeks.

What caught them was enumerating the zone against the authoritative nameserver
rather than trusting the registrar's UI:

```bash
for t in SOA NS A AAAA MX TXT CAA; do dig +short "$t" bleepboard.com @ns1.dyna-ns.net; done
for s in www _dmarc default._domainkey; do dig +short ANY "$s.bleepboard.com" @ns1.dyna-ns.net; done
```

Cloudflare's own import scan also missed the DKIM CNAME. It imported 10 of 11
records; `default._domainkey` had to be added by hand, DNS only. Cloudflare
warns about exactly this on the import screen, and the warning is accurate.

**Before changing nameservers anywhere, dig the zone and diff it against what
the new provider imported.** The snapshot taken that day is in the commit that
added this file.

## Two settings chosen deliberately

**Bot Preference Sync: off.** It prepends Cloudflare's directives to
`robots.txt`. A second `User-agent: *` group risks muddying the `/embed/` and
`/es/embed/` disallows this repo sets. robots.txt stays repo-controlled.

**AI crawler policies: all "Allow".** The site takes roughly 1,500 ChatGPT
sessions a month. Blocking agents would cut real traffic for nothing.

**SSL "Full", not "Full (strict)".** GitHub Pages renews its own certificate,
and strict mode fails closed if that renewal ever stumbles behind the proxy.
Visitors get a valid Cloudflare edge certificate either way.

## Expect a gap at cutover

Cloudflare answers DNS with its proxy IPs as soon as delegation propagates, but
its Universal SSL certificate is issued separately and lags. For a few minutes
after the switch, resolvers that had moved got a TLS handshake failure on 443
while port 80 answered 301. It cleared on its own. If it does not, grey-cloud
the apex A records and www: GitHub Pages then serves its own valid certificate
directly, and the only thing lost is the redirect until you re-proxy.

The `.com` delegation carries a two-day TTL, so stale resolvers can persist
well after most have switched. Ezoic's checker reading a stale cache is the
expected reason for it to keep reporting "seller entries not detected" for a
while after the redirect is demonstrably live.
