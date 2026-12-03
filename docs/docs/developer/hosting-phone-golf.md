# Hosting Phone Golf

Phone Golf (`ds17f/phone-golf`) is a separate game. The Phone Golf apps use
this server for group play, and the server also gives a web leaderboard. Its
own repository deploys it. deadly's Caddy publishes it on the shared external
`web` network. This is **the same pattern as the shop, the loft and
Overhead**. For the full reasons, the safety model and the problems to avoid,
read [Hosting Emma Shop](hosting-emma-shop.md). This page gives only the items
that are specific to Phone Golf.

## What is set up here (additive; the other sites do not change)

- **Caddy block** (`Caddyfile`): `{$GOLF_ADDRESS} { reverse_proxy phone-golf:3000 }`.
- **Own domain** (`Caddyfile`): `{$GOLF_APEX_ADDRESS}` is in the same block
  as `{$GOLF_ADDRESS}`, so both hosts serve the app. `{$GOLF_WWW_ADDRESS}`
  redirects (301) to `{$GOLF_APEX_ADDRESS}`.
- **Compose** (`docker-compose.yml`):
  `GOLF_ADDRESS=${GOLF_ADDRESS:-golf.localhost}` on the `caddy` service. The
  inert default keeps the block valid. Caddy does not request a public
  certificate for it.
  `GOLF_APEX_ADDRESS` (default `golf-apex.localhost`) and `GOLF_WWW_ADDRESS`
  (default `golf-www.localhost`) use the same pattern.
- **Deploy** (`web-deploy.yml`): reads the per-environment GitHub **variables**
  `GOLF_ADDRESS`, `GOLF_APEX_ADDRESS` and `GOLF_WWW_ADDRESS` and writes them
  into the server `.env`.

The Phone Golf container (`phone-golf`, `expose: 3000`, on `web`, no host
ports) comes from its own repository. deadly gives only the route.

## Specific items

- Container name for Caddy: **`phone-golf:3000`**.
- Public host variable: **`GOLF_ADDRESS`** = `phonegolf.makersundays.com` on
  prod. It is not set on other environments.
- Own domain: **`GOLF_APEX_ADDRESS`** = `phonegolf.com` and
  **`GOLF_WWW_ADDRESS`** = `www.phonegolf.com` on prod. The domain is
  registered at GoDaddy. Its A records point to the box IP.
- The store apps of Phone Golf use `GOLF_ADDRESS`. If you change it, you must
  also change the apps and release them again.
- Authentication: each player has a key that the app makes. Caddy only
  forwards the requests.
- Data: SQLite in `/opt/phone-golf/data` on the box. It is separate from the
  deadly volumes.
- Memory: the container has a limit of 256 MB.

## To publish Phone Golf (one environment)

1. Set the GitHub **variables** `GOLF_ADDRESS`, `GOLF_APEX_ADDRESS` and
   `GOLF_WWW_ADDRESS` on the target environment.
2. Make a DNS A record for each host to the box IP. Port 80 must be open for
   ACME.
3. `make web-deploy ENV=<env>`. deadly's Caddy gets the route.
4. Deploy Phone Golf from `ds17f/phone-golf` (`make publish`). The container
   joins `web`. Caddy gets the certificate at the first request.

Until the Phone Golf container runs, `{$GOLF_ADDRESS}` gives 502 **only for
that host**. The other sites are not affected.
