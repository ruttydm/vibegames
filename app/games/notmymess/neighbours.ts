import { hang, middle, truckX } from './air'
import type { Street } from './engine'

/** A computer neighbour. It throws about as fast as a person who is laughing. */
export class Neighbour {
  next = Infinity
  constructor(private street: Street, private id: number) {}

  act(now: number): boolean {
    const { street, id } = this, { view, random } = street, { piano } = view
    this.next = now + 1100 + random() * 1700
    if (piano && !piano.done && (piano.left === id || piano.right === id) && !piano.pushing.includes(id) && now > piano.at + 2500) return street.push(piano, id, true, now)
    const room = street.rooms.get(id) ?? []
    const cat = room.find(({ kind }) => kind === 'cat')
    if (cat && street.held(cat.id, now) > 4500) return street.slip(id, cat.id, now)
    const balloon = room.find(({ kind }) => kind === 'balloon')
    if (balloon && random() < 0.16) return street.slip(id, balloon.id, now)
    const gum = room.find(({ kind }) => kind === 'gum'), plain = room.filter(({ kind }) => !['cat', 'gum', 'balloon', 'clock'].includes(kind))
    if (gum && plain[0] && (gum.stuck?.length ?? 0) < 2 && random() < 0.6) return street.stick(id, gum.id, plain[0].id)
    const clock = room.find(({ rings }) => rings && rings - now < 7000)
    const item = clock && random() < 0.8 ? clock : gum ?? plain[Math.floor(random() * plain.length)]
    if (!item) return false

    const rooms = view.people.length, seat = street.seat(id), up = 15.5 + random() * 5, time = hang(up)
    const { truck } = view, caught = truck && truckX(truck, now + time * 900)
    let to: number
    if (caught && caught > 1 && caught < 15 && random() < 0.3) to = caught + (random() - 0.5) * 3
    else {
      // The tidy ones get the most.
      const others = view.people.map((person, place) => ({ place, mess: person.mess + person.total })).filter(({ place }) => place !== seat).sort((a, b) => a.mess - b.mess)
      to = middle(others[Math.floor(random() ** 1.5 * others.length)]!.place, rooms)
    }
    const vx = (to + (random() - 0.5) * 3 - middle(seat, rooms)) / time, flick = (up - 9.5) / 2
    return street.throw(id, item.id, 0.5, vx / up * flick, flick, now, now)
  }
}
