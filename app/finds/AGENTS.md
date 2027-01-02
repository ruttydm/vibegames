# finds

`app/finds/` - Finds, the small things that come out of a pack after a game: pictures of twelve finds each, in the art style of their
game. `ink.ts` is the kit to draw with, each other file one picture with its ground and its finds (six common, then four uncommon, then
two rare), `index.ts` puts them together, `load.ts` gives a browser one at a time. One drawing serves the pack, the picture and the hole.
A find fits in -60..60 and stands at y = 45, in the inks of `INKS`, without text, gradients or filters. Never change an id or move a find
to another rarity: people have it. Look at them with `bun scripts/finds.ts [picture]`, also at 48 pixels

`app/finds/baked/`, `scripts/finds-bake.ts`, `scripts/finds-looks.ts` - Games that aren't flat ink have a picture with a `look`: `pixel`
(Over the Top), `clay` (the potatoes), `toy` (PIVOT!, Prompt Wars), `liquid` (Liquid War), `glow` (EvoSim), `soil` (Ant Colony), `paint`
(Auralis: real paintings, packed by `scripts/auralis/finds.py`, not by the script below). With the others you still
draw flat, with the outlines; `bun scripts/finds-bake.ts [picture]` turns that into what people see, and the flat shape stays as the
hole. Run it after every change of such a picture and commit both, or `tests/finds.test.ts` fails. `data-print` keeps something flat in
a baked background. When drawings that people have change, raise the number in `findArt()`
