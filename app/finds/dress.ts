import type { Picture } from './ink'

/** What `scripts/finds-bake.ts` made of a picture */
export interface Baked { /** The drawing it was made from */ of: string; back: string; finds: Record<string, string> }
/** Tells whether a drawing changed since it was baked. Names and texts don't matter. */
export function stampOf({ look, back, finds }: Picture) {
  let sum = 5381
  for (const letter of JSON.stringify([look, back, finds.map(({ id, art, at }) => [id, art, look === 'pixel' ? at.slice(2) : 0])])) sum = (sum * 33 ^ letter.charCodeAt(0)) >>> 0
  return sum.toString(36)
}
/** The picture as people see it. The flat drawing stays as the shape of its hole. */
export const dress = (picture: Picture, { back, finds }: Baked): Picture => ({
  ...picture,
  back,
  finds: picture.finds.map(find => picture.look === 'pixel'
    // On the grid of the picture. The turn is in the pixels already.
    ? { ...find, art: finds[find.id]!, at: [Math.round(find.at[0] / 3) * 3, Math.round(find.at[1] / 3) * 3, find.at[2]] }
    : { ...find, art: finds[find.id]!, cut: find.art })
})
