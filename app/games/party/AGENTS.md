# party

Midnight Fever, the party game: `protocol.ts` defines the wire messages, `score.ts` computes scoring, and `fever.css` holds the shared styling. UI and networking live in `app/components/party/shared/`, `app/composables/usePartyGame.ts`, `server/utils/partyManager.ts`, `server/utils/partyDeck.ts`, and `server/routes/_party.ts`.

The TV is `/party` and phone controllers connect at `/party/XXXX/play`; keep those URLs working.
