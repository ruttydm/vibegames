import type { InjectionKey } from 'vue'
import { CHARTS } from '../content/places'
import { folkOf } from '../content/story'
import { zoneOf, type ZoneId } from '../content/zones'
import type { Auralis, Errand } from '../play'
import { placeAt, far } from '../roads'
import { opens } from '../rules'

/** What lies open on this screen, and what somebody is on their way to. */
export type Tab = 'map' | 'hero' | 'beasts' | 'forge' | 'book' | 'together' | 'quests' | 'lands' | 'shop' | 'talk' | 'sight'
export function makeDesk(game: Auralis) {
  const { hero, state, fight, say, serverNow } = game
  const tab = ref<Tab>('map')
  /** The place on the map that is chosen, and the person */
  const place = ref<string>(), person = ref<string>()
  const talking = ref<string>(), sight = ref<string>()
  /** The piece on the anvil */
  const anvil = ref<number>()
  const together = ref<'party' | 'inn' | 'arena' | 'market' | 'clan'>('party')
  const offering = ref<{ u?: number; id?: string }>()
  /** Looking at the map while the hero fights on */
  const peek = ref(false)
  const now = ref(Date.now())
  const timer = setInterval(() => now.value = serverNow(), 500)
  onScopeDispose(() => clearInterval(timer))

  let way: { place?: string; zone?: ZoneId; hunt?: string } | undefined
  const close = () => {
    tab.value = 'map'
    talking.value = sight.value = undefined
  }
  const open = (next: Tab) => {
    if (tab.value === next && next !== 'talk') return close()
    talking.value = undefined
    tab.value = next
  }
  function talk(who: string) {
    talking.value = who
    tab.value = 'talk'
  }
  /** Somebody got where they wanted to be. */
  function arrived() {
    if (!way || state.value.doing === 'walk' || fight.value && !fight.value.over) return
    const { zone } = way
    if (zone && zone !== hero.value.zone) return
    if (way.hunt) {
      say({ do: 'hunt', beast: way.hunt })
      way = undefined
      return
    }
    const spot = way.place && CHARTS[hero.value.zone] ? placeAt(CHARTS[hero.value.zone]!, way.place) : undefined
    if (!spot) return void (way = undefined)
    if (far(spot.at, state.value.at) > 0.03) {
      // In the right land now: the last part on foot.
      if (zone) {
        way = { place: way.place }
        say({ do: 'go', place: spot.id })
      }
      return
    }
    way = undefined
    if (spot.kind === 'folk') talk(spot.who!)
    else if (spot.kind === 'sight') {
      sight.value = spot.id
      tab.value = 'sight'
    } else if (spot.kind === 'hall') {
      together.value = 'clan'
      tab.value = 'together'
    } else if (spot.kind === 'board') {
      together.value = 'party'
      tab.value = 'together'
    } else if (spot.kind === 'tower' || spot.kind === 'road') tab.value = 'lands'
  }
  watch(state, () => void nextTick(arrived))

  function walk(id: string) {
    way = { place: id }
    place.value = person.value = undefined
    close()
    say({ do: 'go', place: id })
  }
  function travel(to: ZoneId) {
    way = undefined
    close()
    say({ do: 'travel', to })
  }
  const mayGo = (zone: ZoneId) => hero.value.level >= opens(zone) && !!CHARTS[zone]
  /** To whatever this step asks for, however far */
  function go({ zone, place, hunt, tab: to }: Pick<Errand, 'zone' | 'place' | 'hunt' | 'tab'>) {
    if (to) {
      talking.value = undefined
      return void (tab.value = to)
    }
    if (!zone) return
    if (zone !== hero.value.zone && !mayGo(zone)) return game.note(`The road to ${zoneOf(zone).name} opens at level ${opens(zone)}.`, true)
    close()
    peek.value = false
    way = { place, zone, hunt }
    if (zone !== hero.value.zone) say({ do: 'travel', to: zone })
    else {
      way.zone = undefined
      if (hunt) {
        way = undefined
        say({ do: 'hunt', beast: hunt })
      } else if (place) say({ do: 'go', place })
    }
  }
  function hunt(beast: string, once = false) {
    way = undefined
    place.value = undefined
    peek.value = false
    close()
    say({ do: 'hunt', beast, ...once && { once: 1 as const } })
  }
  return { tab, place, person, talking, sight, anvil, together, offering, peek, now, open, close, talk, walk, travel, go, hunt, mayGo, nameOf: (who: string) => folkOf(who)?.name ?? '' }
}
export type Desk = ReturnType<typeof makeDesk>
export const DESK: InjectionKey<Desk> = Symbol('auralis-desk')
export const useDesk = () => inject(DESK)!
