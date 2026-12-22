# VibeGames

VibeGames is a set of small browser games built with Nuxt 4, Vue, Tailwind CSS, Phaser, PixiJS and Tone.js. Players use session names without signing up.

| Game | How to play |
| --- | --- |
| Snake | Play solo or share an online room with up to four players. Use the arrow keys or WASD. |
| Asteroids | Rotate and thrust with the arrow keys or WASD. Press Space to fire. |
| EvoSim: Nodes | Design a swimmer, release it and watch it evolve. Share an ocean or race designs online. |
| Ant Colony Tycoon | Paint scent trails, dig chambers and grow the colony, alone or with up to four people. |
| Liquid War | Lead a liquid army around the walls and swallow the others. Alone or in a room of up to 32. |
| Lunar | Land on a deck, lift off, reach orbit and land again, on nine worlds. Up to eight pilots in a room. |
| Waterloo Mini | Command units in a solo battle or play locally with a second player. |
| Midnight Fever | Open /party on a shared display. Two to ten phones join with a QR code or room code. |

## Development

Use Bun 1.3.5 and Node 22.23.5 to match CI. On a Ginger dev box, run `dev up`, then `dev run --bg` and `dev url`. Elsewhere, install with `bun install --frozen-lockfile` and start Nuxt with `bun run dev`.

Run the same checks as the Jog workflow before opening a pull request.

```sh
bun run lint
bun run typecheck
bun test
bun run build
```

With a built instance running, use `node tests/smoke.mjs <base-url>` to check the catalog, thumbnails and multiplayer flows. The test briefly creates a Snake lobby and a party room.

## Architecture

- The catalog lives in `app/composables/useGames.ts`. Game components live in `app/components/game`, with simulation and rendering code in `app/games`. Each catalog entry needs label art in `public/games/<slug>` (drawn by `scripts/labels.mjs`) and a working game on the play stage in `app/pages/games/[slug].vue`.
- The Nitro server handles WebSockets at `/_ws` and lists waiting lobbies at `/api/lobbies`. Online Snake runs one simulation per room. Clients send turns and render the same snapshots.
- Liquid War rooms (`/liquidroom`) run in lockstep: the server sends only seeds and orders, and every browser simulates the same battle with integers. That engine is Rust (`app/games/liquidwar/rust`), compiled to `engine.wasm`; after a change, run `bun run engine` and commit the result. Everything else builds without Rust. In Lunar rooms (`/moonroom`) every pilot flies their own lander and reports its position.
- Party players use the controller route under `/party/[room]/play`. The host display coordinates prompts and timers. The server tracks players, rounds and scores. If the host leaves, another device takes over in the lobby.
- Room state lives in one server process. Restarting it clears active rooms. Use one instance and a proxy that forwards WebSocket upgrades. All devices need access to the same origin.

## Licences

`app/games/liquidwar` and `public/games/liquidwar` (maps, textures, sounds and music) derive from Liquid War 5 and are free software under the GNU GPL, version 2 or later. See `app/games/liquidwar/LICENSE.md` for the credits and the full text.
