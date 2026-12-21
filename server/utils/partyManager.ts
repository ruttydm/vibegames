import { capacity, faces, type Card, type Guest, type Show, type Phase } from '../../app/games/party/protocol'
import { playlist, shuffle } from './partyDeck'

const seconds = { read: 15, write: 35, drop: 22, draw: 50, toast: 35 }
export class Party {
  view: Show
  deck: Card[] = []
  answers = new Map<string, string>()
  authors = new Map<string, string>()
  votes = new Map<string, string>()
  private beforeMidnight: number | null = null

  constructor(code: string, midnight: number) {
    this.view = {
      code,
      midnight,
      celebrating: false,
      guests: [],
      phase: 'lobby',
      round: 0,
      rounds: 0,
      serial: 0,
      entries: [],
      result: '',
      end: 0,
      duration: 0,
      paused: null,
    }
  }

  add(name: string, face: string) {
    const s = this.view
    if (s.phase !== 'lobby') throw Error('Show in progress. Join the next one!')
    if (s.guests.length >= capacity) throw Error('Room full')
    if (!name || name.length > 16) throw Error('Enter a nickname')
    if (s.guests.some((g) => g.name.toLowerCase() === name.toLowerCase())) throw Error('That name is taken')
    const guest: Guest = {
      id: crypto.randomUUID(),
      name,
      face: faces.includes(face) ? face : faces[0]!,
      score: 0,
      gain: 0,
      ready: false,
      online: true,
    }
    s.guests.push(guest)
    return guest.id
  }

  private phase(phase: Phase, time: number, now: number) {
    const s = this.view
    s.phase = phase
    s.serial++
    s.duration = time * 1000
    s.end = time ? now + s.duration : 0
    s.paused = null
    for (const g of s.guests) g.ready = false
  }

  lobby(now: number) {
    const s = this.view
    this.clearRound()
    s.round = s.rounds = 0
    s.card = undefined
    s.guests.forEach((g) => {
      g.score = 0
    })
    this.phase('lobby', 0, now)
  }

  start(now: number) {
    const s = this.view
    if (s.phase !== 'lobby' || s.guests.length < 2 || s.guests.some((g) => !g.online)) return
    this.deck = playlist(s.guests, this.deck)
    s.rounds = this.deck.length
    this.nextCard(now)
  }

  private clearRound() {
    this.answers.clear()
    this.authors.clear()
    this.votes.clear()
    this.view.entries = []
    this.view.result = ''
    this.view.guests.forEach((g) => {
      g.gain = 0
    })
  }

  private nextCard(now: number) {
    const s = this.view
    if (s.round >= s.rounds) {
      this.phase('final', 0, now)
      return
    }
    this.clearRound()
    s.card = this.deck[s.round++]!
    this.phase('play', seconds[s.card.act], now)
  }

  pause(now: number) {
    const s = this.view
    if (!s.end || s.celebrating) return
    if (s.paused === null) s.paused = Math.max(0, s.end - now)
    else {
      s.end = now + s.paused
      s.paused = null
    }
  }

  // The host's local midnight preempts play, preserving manual pauses.
  tick(now: number) {
    const s = this.view
    if (now >= s.midnight - 10000 && now < s.midnight + 15000) {
      if (!s.celebrating) {
        this.beforeMidnight = s.paused === null && s.end ? Math.max(1000, s.end - now) : null
        s.celebrating = true
        return true
      }
      return false
    }
    if (s.celebrating) {
      s.celebrating = false
      if (this.beforeMidnight !== null) s.end = now + this.beforeMidnight
      return true
    }
    if (s.end && s.paused === null && now >= s.end) {
      this.advance(now)
      return true
    }
    return false
  }

  mine(id: string) {
    return this.view.phase === 'vote'
      ? this.view.entries.find((e) => this.authors.get(e.key) === id)?.key
      : undefined
  }

  submit(id: string, answer: string, now: number) {
    const s = this.view
    const g = s.guests.find((p) => p.id === id)
    const card = s.card
    if (!g || g.ready || !card || s.paused !== null || s.celebrating || now >= s.end) return
    if (s.phase === 'vote') {
      if (!this.authors.has(answer) || this.mine(id) === answer) return
      this.votes.set(id, answer)
    } else if (s.phase === 'play') {
      if (!answer) return
      switch (card.act) {
        case 'read':
          if (!['0', '1'].includes(answer)) return
          break
        case 'draw':
          if (answer.length > 170000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(answer)) return
          break
        case 'drop':
          if (!/^\d{1,5}$/.test(answer) || Number(answer) > seconds.drop * 1000) return
          break
        default:
          if (answer.length > 64) return
      }
      this.answers.set(id, answer)
    } else return
    g.ready = true
    // Keep a short beat for the last player to see their choice lock in.
    if (s.guests.every((p) => p.ready || !p.online)) s.end = Math.min(s.end, now + 1200)
  }

  advance(now: number) {
    const s = this.view
    const card = s.card
    if (!card || s.paused !== null || s.celebrating) return
    if (s.phase === 'reveal') return this.nextCard(now)
    if (s.phase !== 'play' && s.phase !== 'vote') return
    if (card.act === 'read') {
      const choice = this.answers.get(card.star!)
      const star = s.guests.find((g) => g.id === card.star)!
      s.result = choice
        ? star.name + ' chose ' + card.choices![Number(choice)]
        : star.name + ' sat this one out'
      for (const g of s.guests) {
        if (choice && g.id !== star.id && this.answers.get(g.id) === choice) g.gain = 2
      }
    } else if (card.act === 'drop') {
      const target = card.target! * 1000
      const diff = (id: string) => Math.abs(Number(this.answers.get(id)) - target)
      const ranked = [...this.answers.keys()].sort((a, b) => diff(a) - diff(b))
      s.entries = ranked.map((id) => ({
        key: id,
        author: id,
        value: (Number(this.answers.get(id)) / 1000).toFixed(3) + 's',
      }))
      s.result = ranked.length ? 'Closest by ' + diff(ranked[0]!) + ' ms' : 'Nobody dropped!'
      for (const g of s.guests) {
        if (this.answers.has(g.id)) g.gain = diff(g.id) === diff(ranked[0]!) ? 4 : diff(g.id) <= 500 ? 2 : 1
      }
    } else {
      if (s.phase === 'play') {
        s.entries = shuffle([...this.answers]).map(([id, value], i) => {
          const key = String(i)
          this.authors.set(key, id)
          return { key, value }
        })
        if (s.entries.length > 1 && s.guests.length > 2) {
          this.phase('vote', 10 + s.entries.length * 2, now)
          return
        }
      }
      for (const entry of s.entries) {
        entry.author = this.authors.get(entry.key)
        entry.votes = [...this.votes.values()].filter((key) => key === entry.key).length
      }
      s.entries.sort((a, b) => b.votes! - a.votes!)
      const best = s.entries[0]?.votes || 0
      for (const g of s.guests) {
        const entry = s.entries.find((e) => e.author === g.id)
        if (!entry) continue
        const bonus = best && entry.votes === best ? 2 : 0
        g.gain = (1 + entry.votes! + bonus) * (card.act === 'toast' ? 2 : 1)
      }
      s.result = best
        ? s.entries[1]?.votes === best
          ? 'Split decision!'
          : 'Crowd favourite!'
        : s.entries.length
          ? 'Take a bow!'
          : 'Tough crowd…'
    }
    s.guests.forEach((g) => {
      g.score += g.gain
    })
    this.phase('reveal', s.entries.length > 4 ? 12 : 8, now)
  }
}
