export const reactions = ['🔥', '😂', '👏', '💀', '💖']
export const capacity = 10
export const faces = ['🪩', '🦩', '🪐', '🍒', '🦖', '👻', '🌶️', '🦄', '🛸', '🍕', '👑', '🐸']
export const titles = {
  read: 'Hot Seat',
  write: 'Fake News',
  draw: 'Bad Art',
  drop: 'Blind Drop',
  toast: 'Last Toast',
}
export type Act = keyof typeof titles
export type Phase = 'lobby' | 'play' | 'vote' | 'reveal' | 'final'
export interface Guest {
  id: string
  name: string
  face: string
  score: number
  gain: number
  online: boolean
  ready: boolean
}
export interface Card {
  act: Act
  prompt: string
  choices?: string[]
  star?: string
  target?: number
}
export interface Entry {
  key: string
  value: string
  author?: string
  votes?: number
}
export interface Show {
  code: string
  guests: Guest[]
  phase: Phase
  serial: number
  round: number
  rounds: number
  card?: Card
  entries: Entry[]
  result: string
  end: number
  duration: number
  paused: number | null
  midnight: number
  celebrating: boolean
}
export type Action = 'start' | 'next' | 'pause' | 'back' | 'remove' | 'submit' | 'leave' | 'react'
export interface Command {
  type: Action | 'create' | 'join' | 'resume'
  code?: string
  ticket?: string
  name?: string
  face?: string
  midnight?: number
  serial?: number
  value?: string
}
export interface Update {
  show?: Show
  error?: string
  id?: string
  ticket?: string
  mine?: string
  now?: number
  left?: boolean
  reaction?: string
}
export function newYear(now: Date) {
  const year = now.getFullYear()
  const thisYear = +new Date(year, 0, 1)
  return +now - thisYear < 20000 ? thisYear : +new Date(year + 1, 0, 1)
}
