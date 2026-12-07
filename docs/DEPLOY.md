# Deploying the hosted pilot

The website stays on Vercel. The backend (analysis, solver, exports) runs in a
container on a server in the EU. Vercel forwards every `/api/...` request to it, so
the website code does not change and the browser never talks to two hosts.

```
browser ──> reqshift.vercel.app ──/api/*──> api.<your-domain> (this container)
                                                  │
                                                  └──> Anthropic API (Claude)
```

## What you need first

| Item | Where | Cost |
| -- | -- | -- |
| An Anthropic API key | console.anthropic.com, Settings, API keys | per use, see below |
| A server in the EU | Hetzner Cloud CX22 (Falkenstein or Nuremberg), or Railway with an EU region | about 5 to 20 EUR a month |
| A domain or subdomain for the API | e.g. `api.reqshift.de` | about 10 EUR a year |

AI cost per analysis, at Claude Opus 5.5 prices ($4 / $20 per million tokens): a
short specification costs a few cents; the 83 page OPTCL tender, read three times
with every audit, is expected to cost a few dollars. Each analysis is capped by
`REQSHIFT_JOB_BUDGET_USD` (default $10). The first real runs will show the exact
figure in `/api/admin/costs`.

## 1. Build and run the container (on the server)

```
git clone https://github.com/Daniyal26/ReqShift.git && cd ReqShift
docker build -t reqshift .
docker run -d --name reqshift --restart unless-stopped \
  -p 127.0.0.1:8020:8020 \
  -v reqshift-data:/data \
  -e ANTHROPIC_API_KEY=sk-ant-... \
  -e REQSHIFT_ACCESS_CODES=code-for-customer-a,code-for-customer-b \
  -e REQSHIFT_ADMIN_TOKEN=a-long-random-string \
  reqshift
```

* `ANTHROPIC_API_KEY` switches the analysis from the Claude CLI to the API.
* `REQSHIFT_ACCESS_CODES` turns on pilot access codes, per-customer separation and
  automatic deletion after `REQSHIFT_RETENTION_DAYS` (default 30).
* `REQSHIFT_ADMIN_TOKEN` enables `GET /api/admin/costs` (send it as the
  `X-Admin-Token` header) to see what each analysis cost.
* Never commit these values. Keep them in the server's environment only.

## 2. HTTPS in front of it

Caddy gets and renews a certificate by itself. `/etc/caddy/Caddyfile`:

```
api.reqshift.de {
    reverse_proxy 127.0.0.1:8020
}
```

Point the domain's DNS A record at the server, then `systemctl reload caddy`.
Check: `curl https://api.reqshift.de/api/backends` answers with `"backends": ["sdk"]`.

## 3. Let Vercel forward /api

In `frontend/vercel.json`, add:

```json
"rewrites": [
  { "source": "/api/:path*", "destination": "https://api.reqshift.de/api/:path*" }
]
```

Commit and push. Vercel redeploys, the website finds a backend, and the Live analysis
page switches from "pilot on request" to the access-code screen on its own.

## 4. After the first deploy

* Run one analysis per access code and check `/api/admin/costs`.
* Update the Security page with the server's real location if it is not Germany.
* Back up the `reqshift-data` volume if analyses must survive the server itself.
