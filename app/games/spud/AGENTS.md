# spud

The 3D kit of the potato games, on Three.js' WebGPU renderer (WebGL 2 where that is missing): `stage.ts` the
renderer, post-processing (`Look`) and quality steps, `materials.ts` procedural skin, paint, metal, wood, cloth and soil, `potato.ts`
the potato with moods and poses, `world.ts` weather, grass and smoke. Look at any scene with
`bun scripts/spud-lab/shoot.ts scripts/spud-lab/kit.ts face golden`; it writes a PNG per scene and prints the frame time
