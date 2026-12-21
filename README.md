# VibeGames

VibeGames is a browser arcade built with Nuxt 4, Vue, Tailwind CSS, Phaser, PixiJS and Tone.js. Players use session names without signing up.

| Game | How to play |
| --- | --- |
| Snake | Play solo or share an online room with up to four players. Use the arrow keys or WASD. |
| Asteroids | Rotate and thrust with the arrow keys or WASD. Press Space to fire. |
| EvoSim | Explore a simulated ecosystem and inspect individual organisms. |
| Ant Colony Tycoon | Place food, follow pheromone trails and upgrade the colony. |
| Waterloo Mini | Command units in a solo battle or play locally with a second player. |
| NYE Party | Open /party on a shared display. Up to six phones can join using a QR code or room code. |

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

- The catalog lives in `app/composables/useGames.ts`. Game components live in `app/components/game`, with simulation and rendering code in `app/games`. Each catalog entry needs a local SVG thumbnail and a route to a working game.
- The Nitro server handles WebSockets at `/_ws` and lists waiting lobbies at `/api/lobbies`. Online Snake runs one simulation per room. Clients send turns and render the same snapshots.
- Party players use the controller route under `/party/[room]/play`. The host display coordinates prompts and timers. The server tracks players, rounds and scores. If the host leaves, another device takes over in the lobby.
- Room state lives in one server process. Restarting it clears active rooms. Use one instance and a proxy that forwards WebSocket upgrades. All devices need access to the same origin.
