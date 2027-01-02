# pivot

PIVOT! (voice-controlled 2-player startup push-your-luck game for one shared screen or optional phone controllers): `engine/` holds the pure seeded rules and practice turn, `room.ts` & `server/routes/pivot.ts` the optional `PIV-XXXX` table room, `PivotPhone.vue` the phone controller, `scene/` the 3D Three.js board, `ui/` the scaled HUD and Web Audio SFX, `voice/` local Vosk speech recognition (model & AudioWorklet live in `public/games/pivot/`), `onboarding.ts` the guided first-turn tutorial, and `director.ts` the mount/dispose lifecycle wrappers (`mountPivot` and `mountPivotRoom`)
