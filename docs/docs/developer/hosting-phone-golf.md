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
- **Compose** (`docker-compose.yml`):
  `GOLF_ADDRESS=${GOLF_ADDRESS:-golf.localhost}` on the `caddy` service. The
  inert default keeps the block valid. Caddy does not request a public
  certificate for it.
- **Deploy** (`web-deploy.yml`): reads the per-environment GitHub **variable**
  `GOLF_ADDRESS` and writes it into the server `.env`.

The Phone Golf container (`phone-golf`, `expose: 3000`, on `web`, no host
ports) comes from its own repository. deadly gives only the route.

## Specific items

- Container name for Caddy: **`phone-golf:3000`**.
- Public host variable: **`GOLF_ADDRESS`** = `phonegolf.makersundays.com` on
  prod. It is not set on other environments.
- The store apps of Phone Golf use this address. If you change it, you must
  also change the apps and release them again.
- Authentication: each player has a key that the app makes. Caddy only
  forwards the requests.
- Data: SQLite in `/opt/phone-golf/data` on the box. It is separate from the
  deadly volumes.
- Memory: the container has a limit of 256 MB.

## To publish Phone Golf (one environment)

1. Set the GitHub **variable** `GOLF_ADDRESS` on the target environment.
2. Make a DNS A record for that host to the box IP. Port 80 must be open for
   ACME.
3. `make web-deploy ENV=<env>`. deadly's Caddy gets the route.
4. Deploy Phone Golf from `ds17f/phone-golf` (`make publish`). The container
   joins `web`. Caddy gets the certificate at the first request.

Until the Phone Golf container runs, `{$GOLF_ADDRESS}` gives 502 **only for
that host**. The other sites are not affected.
