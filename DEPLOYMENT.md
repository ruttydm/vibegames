# Deployment

VibeGames runs at https://games.gingermedia.biz as the Nomad job `vibegames-production` in namespace
`apps` on Ginger's Ashburn host. The path is Cloudflare, the shared `ingress` (TLS), `apps-router`, then this
app. `ginger-infra` owns the first three; its runbook is `docs/runbooks/apps-namespace.md`.

There is no database, no secret and no volume. Rooms and battles live in the memory of one Node process, so
the job always runs exactly one copy.

## Release

Merging does not deploy. From an operator box, in a clean checkout of `origin/main` with green checks:

```sh
infra/release.sh
```

It builds the image, pushes it to `registry.gingermedia.biz/apps/vibegames`, runs the job by digest, waits until
Nomad calls it healthy, and opens the main pages. It uses the box's own operator access; there is no deploy
credential for this repository in CI.

A release ends the games that are being played, and the site is away for a few seconds. Prefer a quiet moment.

## Roll back

Nomad goes back by itself when a new version doesn't become healthy. To go back by hand:

```sh
ginger-nomad --operator job history -namespace=apps vibegames-production
ginger-nomad --operator job revert -namespace=apps vibegames-production <version>
```

## Check

- `https://games.gingermedia.biz/up` answers `ok`. The external monitor watches it.
- `node tests/smoke.mjs https://games.gingermedia.biz` plays through the pages and every kind of room.
- Logs: `ginger-nomad --operator alloc logs -namespace=apps <alloc> web`
