import { LENGTHS, Sea } from '../../app/games/auldlangsea/engine'

/** The server deals the cards and runs the evening. A TV watches; every captain has a phone, a tablet or a computer. */
class SeaTable {
  sea: Sea
  constructor(code: string, tv: boolean) {
    this.sea = new Sea(code, tv, random)
  }
  get view() {
    return this.sea.view
  }
  tick = (now: number) => this.sea.tick(now)
  mine = (id: number) => this.sea.mine(id)
  remove = (id: number) => this.sea.remove(id)
  has = (id: number) => this.sea.captain(id)?.bot === false
  pause = (now: number, on: boolean) => this.sea.pause(now, on)
  add(name: string) {
    const id = this.sea.add(name)
    return id >= 0 ? id : this.view.phase === 'lobby' ? 'full' : 'sailing'
  }
  online(id: number, on: boolean) {
    const captain = this.sea.captain(id)
    if (captain) captain.online = on
  }
  leave(id: number) {
    if (this.view.phase === 'lobby') this.sea.remove(id)
    else Object.assign(this.sea.captain(id)!, { bot: true, online: true })
  }
  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { sea, view } = this, lobby = view.phase === 'lobby'
    if (leads) {
      if (data.start === true && lobby) sea.start(now)
      else if (data.again === true && view.phase === 'final') sea.lobby(now)
      else if (LENGTHS.includes(data.rounds as number) && lobby) view.rounds = data.rounds as number
      else if (data.bot === true && lobby) sea.addBot()
      else if (typeof data.pause === 'boolean') sea.pause(now, data.pause)
      else if (data.skip === true && view.end && view.paused === null && ['battle', 'toll'].includes(view.phase)) sea.advance(now)
      else return this.act(id, data)
      return true
    }
    return this.act(id, data)
  }
  private act(id: number, data: Record<string, unknown>) {
    const { sea, view } = this
    if (id === TV || view.paused !== null) return false
    // A draft stays between the server and this phone.
    if (data.orders) return !!sea.order(id, data.orders, data.ready === true) && (data.ready === true || data.reopen === true)
    if (Number.isInteger(data.battle)) return !!sea.reply(id, data.battle as number, data.answer)
    return Number.isInteger(data.pearl) && !!sea.pearl(id, data.pearl as number)
  }
}

export default defineTable('SEA', (code, { tv }) => new SeaTable(code, tv), ({ sea }, solo) => {
  if (solo) for (let i = 0; i < 3; i++) sea.addBot()
}, {
  slug: 'auldlangsea',
  begin({ sea }, { size, setup }, now) {
    sea.view.rounds = setup as number
    while (sea.view.captains.length < size) sea.addBot()
    sea.start(now)
  },
  spot: ({ view }) => view.captains.some(({ bot }) => bot)
})
