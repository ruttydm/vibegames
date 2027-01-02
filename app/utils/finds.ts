/** Boxes, finds and pictures: what the server tells a browser about them. The drawings themselves are in `app/finds/`. */
export type Rarity = 'common' | 'uncommon' | 'rare'
/** A picture starts with its six common finds, then four uncommon ones and two rare ones. */
export const rarity = (place: number): Rarity => place < 6 ? 'common' : place < 10 ? 'uncommon' : 'rare'
/** Of a hundred boxes, so many hold a find of this kind. We show these numbers on the site, so keep them honest. */
export const CHANCES: Record<Rarity, number> = { common: 60, uncommon: 30, rare: 10 }
/** A box comes after somewhere between these numbers of sticks. Nobody knows when, and the very first play always brings one. */
export const FUSE = [90, 190] as const
/** Spares for one find you miss, whichever it is */
export const PRICE = 3

/** A find in a picture of yours. What you don't have yet says where it goes and how rare it is, and nothing more. */
export interface Spot { id: string; rarity: Rarity; place: string; have: boolean; name?: string; text?: string }
export interface Shown { id: string; title: string; games: string[]; ground: string; on: 'ink' | 'paper'; finds: Spot[] }
/** Everything somebody collected */
export interface Shelf {
  /** The games that the boxes came from, newest first. They wait as long as you like. */
  boxes: string[]
  spares: number
  /** The picture that every other box is for. Nothing when all of them are complete. */
  table?: string
  /** The find they wear beside their name */
  stamp?: string
  pictures: Shown[]
}
/** What was in the box */
export interface Opened { find: string; name: string; text: string; rarity: Rarity; picture: string; title: string; /** They had it already */ spare: boolean; /** How many finds of this picture they have now */ have: number; /** Boxes that still wait */ left: number; /** The game that the next one came from */ next?: string; spares: number; /** The ones they didn't have before */ achievements: string[] }
/** What the spares brought besides the find */
export interface Swapped { achievements: string[] }

/** Games with a picture of their own. The game page names it, and doesn't load a single drawing for that. */
export const PICTURE_OF: Record<string, [id: string, title: string] | undefined> = {
  overthetop: ['trench', 'All quiet, mostly'],
  auldlangsea: ['ship', 'The Damp Biscuit'],
  snake: ['garden', 'Dawn patrol'], escargo: ['garden', 'Dawn patrol'], bumpercrop: ['garden', 'Dawn patrol'],
  antcolony: ['anthill', 'The long way home'],
  whatgoesaround: ['orbit', 'Parking orbit'], lunar: ['orbit', 'Parking orbit'], asteroids: ['orbit', 'Parking orbit'],
  poker: ['room', 'The back room'], onemorerule: ['room', 'The back room'],
  notmymess: ['block', 'Number 14'], treadlightly: ['block', 'Number 14'], mindthestep: ['block', 'Number 14'],
  mudcrowns: ['market', 'Mud market'],
  heavystarch: ['spud', 'Below decks'], deepfurrow: ['spud', 'Below decks'], peelout: ['spud', 'Below decks'],
  waterloo: ['tent', 'Plan B'],
  promptwars: ['orders', 'As you commanded'],
  liquidwar: ['tide', 'High tide'],
  evosim: ['shallow', 'The shallow end'],
  pivot: ['garage', 'Worth a billion'], suepeople: ['garage', 'Worth a billion'],
  brightspark: ['exam', 'The control group'], gutfeeling: ['exam', 'The control group'],
  auralis: ['cupboard', 'Nine lands, three shelves'],
  whereonearth: ['luggage', 'Lost property'],
  wingit: ['chimney', 'Home, sort of'],
  party: ['saturday', '1:47 a.m.'],
  digin: ['plot', 'Somebody’s coming up']
}

/** A browser keeps a drawing for a week, so raise the number when drawings that people have change. */
export const findArt = (id: string) => `/finds/${id}.svg?2`
