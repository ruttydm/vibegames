/** What there is to eat, to carry and to do in Little Crumbing. Only lists and numbers. */
import type { BirdId } from './birds'

export type Kind = 'twig' | 'key' | 'ring' | 'spoon' | 'coin' | 'letter' | 'pants' | 'sock' | 'shirt' | 'gnome' | 'cone' | 'ball' | 'flower'
  | 'tophat' | 'cap' | 'sunhat' | 'helmet' | 'wig' | 'glasses' | 'phone'
  | 'chips' | 'icecream' | 'sandwich' | 'crust' | 'apple' | 'berries' | 'grapes' | 'worm' | 'fish' | 'cake' | 'croissant' | 'beans'
export interface Ware {
  name: string
  /** A pigeon lifts 1, a goose 3 */
  weight: number
  shiny?: boolean
  /** How many dots it fills, and the ink that comes out */
  food?: [dots: number, ink: string]
  /** Somebody wears it */
  worn?: boolean
  /** Seconds before there is a new one */
  back: number
  /** Said by whoever takes it */
  yes?: string
}
const WHITE = '#fdfaf0', GREEN = '#7fb13c', PURPLE = '#6a3f86', PINK = '#f08ca8', BROWN = '#8a5a38', ORANGE = '#f0882c', RED = '#d92b1e'
export const WARES: Record<Kind, Ware> = {
  twig: { name: 'a twig', weight: .3, back: 25, yes: 'The start of a house.' },
  key: { name: 'somebody’s keys', weight: .4, shiny: true, back: 90, yes: 'They won’t need these.' },
  ring: { name: 'a ring', weight: .2, shiny: true, back: 120, yes: 'I do.' },
  spoon: { name: 'a spoon', weight: .4, shiny: true, back: 90 },
  coin: { name: 'a coin', weight: .2, shiny: true, back: 80, yes: 'Rich!' },
  letter: { name: 'a letter', weight: .3, back: 60, yes: 'Air mail.' },
  pants: { name: 'underpants', weight: .4, back: 80, yes: 'Somebody’s best pair.' },
  sock: { name: 'one sock', weight: .2, back: 60, yes: 'Now you know where they go.' },
  shirt: { name: 'a shirt', weight: .6, back: 80 },
  gnome: { name: 'a gnome', weight: 2.1, back: 90, yes: 'He is happy to be moving.' },
  cone: { name: 'a traffic cone', weight: 1.5, back: 90, yes: 'You are roadworks now.' },
  ball: { name: 'the football', weight: .9, back: 45, yes: 'Handball!' },
  flower: { name: 'a flower', weight: .2, back: 40 },
  tophat: { name: 'the top hat', weight: .7, worn: true, back: 75, yes: 'It suits you better.' },
  cap: { name: 'a cap', weight: .4, worn: true, back: 60 },
  sunhat: { name: 'a sun hat', weight: .5, worn: true, back: 60 },
  helmet: { name: 'a hard hat', weight: 1.1, worn: true, back: 75, yes: 'Safety first.' },
  wig: { name: 'somebody’s hair', weight: .4, worn: true, back: 75, yes: 'So it wasn’t real.' },
  glasses: { name: 'glasses', weight: .2, shiny: true, worn: true, back: 75, yes: 'Everything is a blur. For them.' },
  phone: { name: 'a phone', weight: .5, shiny: true, back: 75, yes: 'You have no thumbs, but still.' },
  chips: { name: 'chips', weight: .5, food: [4, WHITE], back: 40, yes: 'Salt and victory.' },
  icecream: { name: 'an ice cream', weight: .5, food: [4, PINK], back: 45, yes: 'Brain freeze.' },
  sandwich: { name: 'a sandwich', weight: .6, food: [3, BROWN], back: 45, yes: 'Cheese. Excellent.' },
  crust: { name: 'a crust', weight: .3, food: [2, WHITE], back: 30, yes: 'A classic.' },
  apple: { name: 'an apple core', weight: .3, food: [2, GREEN], back: 35 },
  berries: { name: 'blackberries', weight: .2, food: [3, PURPLE], back: 35, yes: 'This will stain.' },
  grapes: { name: 'grapes', weight: .4, food: [3, GREEN], back: 35 },
  worm: { name: 'a worm', weight: .2, food: [2, BROWN], back: 30, yes: 'The early bird.' },
  fish: { name: 'a fish', weight: .8, food: [5, WHITE], back: 40, yes: 'Still wet.' },
  cake: { name: 'wedding cake', weight: .6, food: [5, PINK], back: 25, yes: 'To the happy couple!' },
  croissant: { name: 'a croissant', weight: .3, food: [3, WHITE], back: 40, yes: 'Ooh la la.' },
  beans: { name: 'cold beans', weight: .4, food: [3, ORANGE], back: 40, yes: 'You will regret this. So will they.' }
}
export const isKind = (k: unknown): k is Kind => typeof k === 'string' && k in WARES
export const inkName = (ink: string) => ({ [WHITE]: 'white', [GREEN]: 'green', [PURPLE]: 'purple', [PINK]: 'pink', [BROWN]: 'brown', [ORANGE]: 'orange', [RED]: 'red' })[ink] ?? 'white'
export const CLASSIC = WHITE

/** Dots in the belly. A little comes back by itself, so nobody is ever really out. */
export const BELLY = 8, SPARE = 2, REFILL = 11
/** A nest, from the first twig to the chick that flies away */
export const TWIGS = 5, WARM_FOR = 14, MEALS = 3
/** How far away a beak reaches, in metres, on the screen. The server allows for the road a message travels. */
export const BEAK = 2.3, TRUST = 8

export const CHICKS = ['Crumb', 'Biscuit', 'Pip', 'Waffle', 'Noodle', 'Pickle', 'Dumpling', 'Pudding', 'Sprout', 'Toffee', 'Gravy', 'Nugget', 'Turnip', 'Custard', 'Bubbles', 'Sir Flaps'] as const
export const TRAITS = ['afraid of heights', 'thinks it is a cat', 'sings at four in the morning', 'collects bottle tops', 'has never been wrong', 'wants to be a penguin', 'bites', 'is in love with a lamp post', 'knows a shortcut', 'is sure it left the oven on', 'laughs at funerals', 'owes you a worm'] as const

/** The list. Each one is a small story that is over in a minute or two. */
export interface Deed { id: string; name: string; what: string; /** How often */ n?: number; /** Counts for this kind of bird only */ only?: BirdId }
export const DEEDS: Deed[] = [
  { id: 'off', name: 'Leave the house', what: 'Jump off the clock tower.' },
  { id: 'hats', name: 'Hat-trick', what: 'Hit three different people.', n: 3 },
  { id: 'chips', name: 'Chip off the block', what: 'Take chips out of somebody’s hand.' },
  { id: 'wire', name: 'On hold', what: 'Sit on a telephone wire for ten seconds.', n: 10 },
  { id: 'car', name: 'Wipers', what: 'Hit a moving car.' },
  { id: 'dive', name: 'No licence', what: 'Dive faster than 110 kilometres an hour.' },
  { id: 'warm', name: 'Lift', what: 'Let warm air carry you above 90 metres.' },
  { id: 'nest', name: 'Property ladder', what: 'Build a nest from five twigs.', n: 5 },
  { id: 'hat', name: 'Off with it', what: 'Take a hat from a head.' },
  { id: 'egg', name: 'Well, well', what: 'Hatch an egg.' },
  { id: 'fly', name: 'Empty nest', what: 'Feed a chick until it flies off.' },
  { id: 'mayor', name: 'Civic duty', what: 'Hit the mayor.' },
  { id: 'statue', name: 'Art critic', what: 'Give the statue five new spots.', n: 5 },
  { id: 'ice', name: 'Ninety-nine', what: 'Take an ice cream from somebody.' },
  { id: 'bus', name: 'Fare dodger', what: 'Ride on the bus for twenty seconds.', n: 20 },
  { id: 'skim', name: 'Low fare', what: 'Fly four seconds just above the sea.', n: 4 },
  { id: 'rolls', name: 'Showing off', what: 'Do three barrel rolls in ten seconds.', n: 3 },
  { id: 'cock', name: 'New weathercock', what: 'Sit on top of St Loaf’s.' },
  { id: 'pants', name: 'Flying the flag', what: 'Drop underpants on a tower.' },
  { id: 'wig', name: 'Case closed', what: 'Find out whose hair isn’t his.' },
  { id: 'wheel', name: 'Free ride', what: 'Go over the top on the big wheel.' },
  { id: 'inks', name: 'Painter', what: 'Use four different colours.', n: 4 },
  { id: 'gnome', name: 'Room with a view', what: 'Put a gnome on a roof. Somebody strong can carry one.' },
  { id: 'post', name: 'Air mail', what: 'Bring a letter to the lighthouse.' },
  { id: 'goal', name: 'Hand of bird', what: 'Drop the football in a goal.' },
  { id: 'pier', name: 'Mind your head', what: 'Fly under the pier.' },
  { id: 'cake', name: 'Uninvited', what: 'Have some of the wedding cake.' },
  { id: 'selfie', name: 'Good side', what: 'Borrow a phone.' },
  { id: 'cat', name: 'Nine lives, one bird', what: 'Get away from a cat that jumps.' },
  { id: 'panic', name: 'Crowd control', what: 'Scare five people with one call. Some birds are louder.', n: 5 },
  { id: 'site', name: 'Planning permission', what: 'Fly through the unfinished building.' },
  { id: 'top', name: 'Fresh air', what: 'Sit on the top of Cold Crust Hill.' },
  { id: 'three', name: 'Committee meeting', what: 'Sit close to two other birds.' },
  { id: 'lamp', name: 'Night shift', what: 'Sit on a lamp post in the dark.' },
  { id: 'tour', name: 'Local', what: 'See sixteen places in and around town.', n: 16 },
  { id: 'job', name: 'Good citizen', what: 'Help to finish one of the town’s jobs.' }
]

/** Jobs for everybody in town together. No clock; they take as long as they take. */
export interface Job { id: 'statue' | 'laundry' | 'gnomes' | 'cake' | 'wire' | 'hats'; name: string; what: string; n: number; done: string }
export const JOBS: Job[] = [
  { id: 'statue', name: 'Spring cleaning, backwards', what: 'Cover the statue on the square', n: 16, done: 'The statue is now officially modern art.' },
  { id: 'laundry', name: 'Wash day', what: 'Drop laundry on the town hall or its tower', n: 4, done: 'The town hall has never looked so fresh.' },
  { id: 'cake', name: 'The cake job', what: 'Take the wedding cake apart, on the promenade', n: 6, done: 'The wedding goes on with crisps.' },
  { id: 'hats', name: 'Hat amnesty', what: 'Drop hats in the fountain', n: 3, done: 'The fountain looks very distinguished.' },
  { id: 'wire', name: 'Union meeting', what: 'Sit together on one wire', n: 3, done: 'All in favour? Coo. Carried.' },
  { id: 'gnomes', name: 'Free the gnomes', what: 'Bring gnomes to the bandstand in the park', n: 2, done: 'The gnomes start a band. It is not good.' }
]
/** What birds say at the press of a key. There is no other chat. */
export const CALL_EVERY = 1.1
