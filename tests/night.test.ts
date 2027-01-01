import { describe, expect, test } from 'bun:test'
import { TV_SEAT } from '../app/utils/night'
import { roomPath } from '../app/utils/rooms'
import { Night } from '../server/utils/night'

/** A night with `people` guests, all connected */
function evening(people: number, tv = false, random = () => 0) {
  const night = new Night('PLAY-TEST', random)
  if (tv) night.online(TV_SEAT, true, 0)
  for (let i = 1; i <= people; i++) night.online(night.add('P' + i, 0)!, true, 0)
  return night
}
/** Vote, count and let the winner's sign pass */
function play(night: Night, slug: string) {
  for (const { id } of night.view.guests) night.choose(id, slug, 0)
  night.tick(night.view.end)
  night.tick(night.view.end)
}

describe('game night', () => {
  test('PIVOT! can be voted on, picked on TV with 0–2 phones, and opens a PIV room', () => {
    const soloTv = evening(0, true)
    soloTv.pick(TV_SEAT, 'pivot', 0)
    expect(soloTv.view).toMatchObject({ phase: 'play', game: 'pivot', maker: TV_SEAT })

    const night = evening(2, true)
    night.choose(1, 'pivot', 0)
    expect(night.view.guests[0]?.vote).toBe('pivot')
    night.pick(TV_SEAT, 'pivot', 0)
    expect(night.view).toMatchObject({ phase: 'play', game: 'pivot', maker: TV_SEAT })
    night.opened(TV_SEAT, 'PIV-AAAA')
    expect(night.view).toMatchObject({ room: 'PIV-AAAA', end: 0 })

    // Too many players for a 2-player room
    const crowd = evening(3, true)
    crowd.choose(1, 'pivot', 0)
    crowd.pick(TV_SEAT, 'pivot', 0)
    expect(crowd.view).toMatchObject({ phase: 'vote', end: 0 })
    expect(crowd.view.guests[0]?.vote).toBeUndefined()
  })

  test('shared-screen games require a TV, play without a room timeout, and handle disconnects and transitions', () => {
    const couch = () => [{ slug: 'couch', maxPlayers: 2, sharedScreen: true }, { slug: 'snake', maxPlayers: 16 }]
    const phonesOnly = new Night('PLAY-NO-TV', () => 0, couch)
    phonesOnly.online(phonesOnly.add('P1', 0)!, true, 0)
    phonesOnly.online(phonesOnly.add('P2', 0)!, true, 0)
    phonesOnly.choose(1, 'couch', 0)
    expect(phonesOnly.view.guests[0]?.vote).toBeUndefined()
    // Cannot adopt a shared-screen game without a TV
    phonesOnly.adopt('couch', 'SNAK-AAAA', 0)
    expect(phonesOnly.view.phase).toBe('vote')

    const withTv = new Night('PLAY-TV', () => 0, couch)
    withTv.online(TV_SEAT, true, 0)
    for (let i = 1; i <= 4; i++) withTv.online(withTv.add('P' + i, 0)!, true, 0)
    withTv.choose(1, 'couch', 0)
    expect(withTv.view.guests[0]?.vote).toBe('couch')
    withTv.pick(TV_SEAT, 'couch', 0)
    expect(withTv.view).toMatchObject({ phase: 'play', game: 'couch', room: undefined, end: 0 })
    // Ignores stray room opens and never times out waiting for a room code
    withTv.opened(TV_SEAT, 'SNAK-AAAA')
    expect(withTv.view.room).toBeUndefined()
    expect(withTv.tick(60000)).toBe(false)
    expect(withTv.view.phase).toBe('play')
    withTv.done(TV_SEAT, 60000)
    expect(withTv.view).toMatchObject({ phase: 'vote', played: ['couch'] })

    // If the TV disconnects during the winner banner ('next'), fall back to vote instead of stranding phones
    withTv.choose(1, 'couch', 70000)
    withTv.tick(withTv.view.end)
    expect(withTv.view).toMatchObject({ phase: 'next', game: 'couch' })
    withTv.online(TV_SEAT, false, 71000)
    withTv.tick(withTv.view.end)
    expect(withTv.view).toMatchObject({ phase: 'vote', game: undefined })

    // Taking another room from a shared-screen game records the shared-screen game in `played`
    const singleTv = new Night('PLAY-ONE', () => 0, couch)
    singleTv.online(TV_SEAT, true, 0)
    singleTv.pick(TV_SEAT, 'couch', 0)
    singleTv.take(TV_SEAT, 'snake', 'SNAK-BBBB', 1000)
    expect(singleTv.view).toMatchObject({ phase: 'play', game: 'snake', room: 'SNAK-BBBB', played: ['couch'] })
  })

  test('its code opens the night', () => {
    expect(roomPath('play-7q2b')).toBe('/night/PLAY-7Q2B')
  })

  test('the clock starts with the first vote and hurries when everybody voted', () => {
    const night = evening(3)
    expect(night.view.end).toBe(0)
    night.choose(1, 'snake', 1000)
    expect(night.view.end).toBe(21000)
    night.choose(2, 'snake', 2000)
    night.choose(3, 'waterloo', 3000)
    expect(night.view.end).toBe(6000)
    expect(night.tick(5999)).toBe(false)
    expect(night.tick(6000)).toBe(true)
    expect(night.view).toMatchObject({ phase: 'next', game: 'snake' })
    night.tick(night.view.end)
    expect(night.view).toMatchObject({ phase: 'play', game: 'snake', maker: 1 })
  })

  test('a vote taken back stops the clock', () => {
    const night = evening(2)
    night.choose(1, 'snake', 0)
    night.choose(1, 'snake', 10)
    expect(night.view.end).toBe(0)
  })

  test('a tie is drawn, and a game that no longer fits is out', () => {
    const night = evening(2, false, () => 0.99)
    night.choose(1, 'snake', 0)
    night.choose(2, 'asteroids', 0)
    night.tick(night.view.end)
    expect(night.view.game).toBe('asteroids')

    const left = evening(2)
    left.choose(1, 'snake', 0)
    left.choose(2, 'asteroids', 0)
    left.online(2, false, 0)
    left.tick(left.view.end)
    expect(left.view.game).toBe('snake')
  })

  test('only games that suit the group can win', () => {
    const night = evening(5)
    night.choose(1, 'asteroids', 0)
    night.choose(1, 'party', 0)
    night.choose(1, 'pacman', 0)
    expect(night.view.guests[0]!.vote).toBeUndefined()
    night.online(TV_SEAT, true, 0)
    night.choose(1, 'party', 0)
    expect(night.view.guests[0]!.vote).toBe('party')
  })

  test('the maker opens the room, and only a room of that game', () => {
    const night = evening(2, true)
    play(night, 'snake')
    night.opened(1, 'SNAK-AAAA')
    night.opened(TV_SEAT, 'WAT-AAAA')
    expect(night.view.room).toBeUndefined()
    night.opened(TV_SEAT, 'SNAK-AAAA')
    expect(night.view).toMatchObject({ room: 'SNAK-AAAA', end: 0 })
  })

  test('a room that never opens brings the vote back', () => {
    const night = evening(2)
    play(night, 'snake')
    night.tick(night.view.end)
    expect(night.view).toMatchObject({ phase: 'vote', played: [], game: undefined })
  })

  test('more than half call for the next game, the TV alone does', () => {
    const night = evening(4)
    play(night, 'snake')
    night.done(1, 0)
    night.done(2, 0)
    expect(night.view.phase).toBe('play')
    night.done(3, 0)
    expect(night.view).toMatchObject({ phase: 'vote', played: ['snake'] })
    expect(night.view.guests.some(({ done, vote }) => done || vote)).toBe(false)

    night.online(TV_SEAT, true, 0)
    play(night, 'snake')
    night.done(TV_SEAT, 0)
    expect(night.view.phase).toBe('vote')
  })

  test('people who leave don’t hold the others up', () => {
    const night = evening(3)
    play(night, 'snake')
    night.done(2, 0)
    night.remove(1, 0)
    expect(night.view.phase).toBe('play')
    expect(night.view.maker).toBe(2)
    night.online(3, false, 0)
    expect(night.view.phase).toBe('vote')
  })

  test('a room that is already open becomes tonight’s game', () => {
    const night = evening(1)
    night.adopt('waterloo', 'WAT-AAAA', 0)
    expect(night.view).toMatchObject({ phase: 'play', game: 'waterloo', room: 'WAT-AAAA', end: 0 })
    // Alone you can go on to another game from its own page; with company you can't drag them along.
    night.take(1, 'snake', 'SNAK-AAAA', 0)
    expect(night.view).toMatchObject({ game: 'snake', room: 'SNAK-AAAA', played: ['waterloo'] })
    night.online(night.add('P2', 0)!, true, 0)
    night.take(1, 'waterloo', 'WAT-BBBB', 0)
    expect(night.view.game).toBe('snake')
  })

  test('the TV picks without a vote, before anybody is in', () => {
    const night = evening(0, true)
    night.pick(TV_SEAT, 'asteroids', 0)
    expect(night.view).toMatchObject({ phase: 'play', game: 'asteroids', maker: TV_SEAT })
  })
})
