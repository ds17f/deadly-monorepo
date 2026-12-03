# Hosting Phone Golf

Phone Golf (`ds17f/phone-golf`) is a separate game. The Phone Golf apps use
this server for group play, and the server also gives a web leaderboard. Its
own repository deploys it. deadly's Caddy publishes it on the shared external
`web` network. This is **the same pattern as the shop, the loft and
Overhead**. For the full reasons, the safety model and the problems to avoid,
read [Hosting Emma Shop](hosting-emma-shop.md). This page gives only the items
that are specific to Phone Golf.

## What is set up here (additive; the other sites do not change)

- **Caddy blocks** (`Caddyfile`):
  - `{$GOLF_ADDRESS}, {$GOLF_OLD_ADDRESS}` → `reverse_proxy phone-golf:3000`
  - `{$GOLF_WWW_ADDRESS}` → `redir https://{$GOLF_ADDRESS}{uri} permanent`
  - `{$GOLF_DEV_ADDRESS}` → `reverse_proxy phone-golf-dev:3000`
- **Compose** (`docker-compose.yml`): the four variables on the `caddy`
  service. Each has an inert default (`golf.localhost`, `golf-old.localhost`,
  `golf-www.localhost`, `golf-dev.localhost`) that keeps its block valid.
  Caddy does not request a public certificate for them.
- **Deploy** (`web-deploy.yml`): reads the per-environment GitHub
  **variables** and writes them into the server `.env`.

The Phone Golf containers (`phone-golf` and `phone-golf-dev`, `expose: 3000`,
on `web`, no host ports) come from their own repository. deadly gives only the
routes.

## Specific items

- Container names for Caddy: **`phone-golf:3000`** (prod) and
  **`phone-golf-dev:3000`** (the development server of debug builds).
- Variables on prod: `GOLF_ADDRESS` = `phonegolf.com`, `GOLF_OLD_ADDRESS` =
  `phonegolf.makersundays.com`, `GOLF_WWW_ADDRESS` = `www.phonegolf.com`,
  `GOLF_DEV_ADDRESS` = `dev.phonegolf.com`. They are not set on other
  environments.
- The store apps use `phonegolf.com`, and invite links
  (`https://phonegolf.com/r/<code>`) open the apps. If you change the host,
  you must also change the apps and release them again.
- Keep `GOLF_OLD_ADDRESS` until no installed build uses the old host. It is
  the same app, not a redirect: a redirect breaks the POST calls of the apps.
- Authentication: each player has a key that the app makes. Caddy only
  forwards the requests.
- Data: SQLite in `/opt/phone-golf/data` on the box. It is separate from the
  deadly volumes.
- Memory: the container has a limit of 256 MB.

## To publish Phone Golf (one environment)

1. Set the GitHub **variables** above on the target environment.
2. Make DNS A records to the box IP for each host (`phonegolf.com`,
   `www.phonegolf.com`, `dev.phonegolf.com`). Port 80 must be open for ACME.
3. `make web-deploy ENV=<env>`. deadly's Caddy gets the route.
4. Deploy Phone Golf from `ds17f/phone-golf` (`make publish`). The container
   joins `web`. Caddy gets the certificate at the first request.

Until the Phone Golf container runs, `{$GOLF_ADDRESS}` gives 502 **only for
that host**. The other sites are not affected.
