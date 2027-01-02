<script setup lang="ts">
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import { playerRange } from '~/composables/useGames'
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const games = useGames().getMultiplayerGames()
const crumbs = [{ name: 'Home', to: '/' }, { name: 'Play together' }]
const how: Record<string, [string, string, string]> = {
  asteroids: ['Open a room', '/games/asteroids?create=1', 'Fly up to four ships together. Share the score and keep your fleet alive.'],
  snake: ['Open a room', '/games/snake?create=1', 'Up to 16 snakes on one field. The last one moving wins.'],
  heavystarch: ['Open a room', '/games/heavystarch?create=1', 'Two laptops and a TV. Duel inside two halves of one war machine, then join them against the county.'],
  evosim: ['Open a room', '/games/evosim?create=1', 'Share one ocean, or race two designs in a two-minute arena. Pick which inside the game.'],
  antcolony: ['Open a room', '/games/antcolony?create=1', 'Everyone runs the same colony: paint, dig and defend together.'],
  liquidwar: ['Open a room', '/games/liquidwar?create=1', 'Up to 32 armies on one map. Computer generals fill the empty places.'],
  waterloo: ['Open a room', '/games/waterloo?create=1', 'Up to eight generals share two armies. Fight each other, or together against the computer.'],
  digin: ['Open a room', '/games/digin?create=1', 'Up to four of you, one lamp, and everybody who used to live here. Dig in together until the last grave is closed.'],
  auralis: ['Walk in', '/games/auralis?play=1', 'One painted world with everybody in it. No room and no code: meet at the well, ask each other along and fight side by side.'],
  overthetop: ['Open a room', '/games/overthetop?create=1', 'Two armies, up to six generals. Share a trench with your friends, or sit in the one across.'],
  promptwars: ['Open a war', '/games/promptwars?create=1', 'Bring your own AI agent and let it command your army against somebody else’s. Duel, two against two, or together against the computer.'],
  mudcrowns: ['Open a room', '/games/mudcrowns?create=1', 'Up to eight towns on one map, each on its own phone. Alone, in two sides, or together against the computer.'],
  deepfurrow: ['Open a room', '/games/deepfurrow?create=1', 'Two laptops dig in secret, the TV shows the hill. Fight each other, then sink the machine together.'],
  wingit: ['Open a room', '/games/wingit?create=1', 'Up to twelve birds over one town, and nobody in a hurry. Steal chips, share a wire and do the town’s odd jobs together.'],
  whatgoesaround: ['Open a room', '/games/whatgoesaround?create=1', 'Up to six players, each with a planet round the same sun. Real orbits, real fuel, and everything you throw comes back.'],
  auldlangsea: ['Open a room', '/games/auldlangsea?create=1', 'Up to eight pirate captains bluff for islands with a hand of poker. Your cards stay secret on your own phone.'],
  poker: ['Open a table', '/games/poker?create=1', 'Up to eight people, twenty-one kinds of poker and a box of matches each. Computer players fill the empty chairs.'],
  brightspark: ['Open a room', '/games/brightspark?create=1', 'Up to twelve people take the same IQ test. Everyone answers on their own screen, and the fastest right answer earns the most.'],
  gutfeeling: ['Open a room', '/games/gutfeeling?create=1', 'Up to twelve people guess the same sheep, seconds and strange numbers. Nobody has to know anything, and the closest guess gets the most.'],
  whereonearth: ['Open a room', '/games/whereonearth?create=1', 'Up to eight people on one map: countries, flags, capitals and cities from above. Everybody plays at their own level, and sends the others postcards.'],
  notmymess: ['Play on TV', '/games/notmymess?create=1&tv=1', 'Your phone is a room under the TV. Flick your junk out through the top and it lands in somebody else’s phone. Up to eight.'],
  onemorerule: ['Open a room', '/games/onemorerule?create=1', 'Chess that keeps adding rules. One against one, or two teams of up to four who take turns. The first side to lose track loses.'],
  bumpercrop: ['Open a room', '/games/bumpercrop?create=1', 'Two animals, one field of fruit. You both aim, you both shoot at the same moment, and every crash costs you the top of your pile. First to three rounds.'],
  mindthestep: ['Open a room', '/games/mindthestep?create=1', 'Rig your house with marbles, irons and skateboards, plan a raid on your friend’s, and watch both go wrong. One against one, about five minutes.'],
  escargo: ['Open a room', '/games/escargo?create=1', 'Two to four snails race across the garden, fence each other in with matches and open matchboxes full of tricks. Computer snails fill the grid.'],
  peelout: ['Open a room', '/games/peelout?create=1', 'Two potatoes escape a giant kitchen together, and only one carries the sticker out. Two laptops, and a TV for the cook.'],
  lunar: ['Open a room', '/games/lunar?create=1', 'Up to eight pilots over one world. Race for points, or shoot each other down.'],
  treadlightly: ['Open a room', '/games/treadlightly?create=1', 'Two tinkers fetch pots off the sand while the Landlady listens underneath. One phone or computer each, or two on one keyboard.'],
  pivot: ['Open a room', '/games/pivot?create=1', 'Two rival startups on a TV with one mic, or on two phones. Shout PUSH, SHIP IT, PROVE IT and PIVOT from the couch, or tap commands on your phone.'],
  party: ['Play on TV', '/party', 'Best in one room, with a TV or laptop as the screen and a phone each.']
}

usePageTheme('sulphur')
useSiteMeta('Play together – online rooms, TV games and public matches', 'Join a friend with a room code, host a game on your TV for phones, or jump into a public match. Free multiplayer games in your browser.')
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        itemListJsonLd('Multiplayer games on VibeGames', games),
        breadcrumbJsonLd(crumbs, '/multiplayer')
      ]
    })
  }]
})
</script>

<template>
  <div>
    <MatchBoard />
    <div class="wrap">
      <section class="find">
        <GuideCrumbs class="wide" :items="crumbs" />
        <h1>Find a match</h1>
        <div>
          <p>Someone sent you a code? Type it here. The code knows which game it’s for.</p>
          <CodeForm />
        </div>
        <div>
          <h2>No code?</h2>
          <p>Join a public match above, or press Play now. You play with whoever is here, and computer players fill the empty places.</p>
        </div>
        <div class="evening">
          <h2>More than one game?</h2>
          <p>Start a game night. Everyone joins once with one code, goes along from game to game and votes for the next. On a TV, open <NuxtLink to="/tv"><u>the TV page</u></NuxtLink> instead.</p>
          <Button to="/night" variant="line" icon="mdi:vote">Start a game night</Button>
        </div>
      </section>

      <section>
        <h2 class="start">Or start your own</h2>
        <ul>
          <li v-for="game in games" :key="game.slug" class="label" :data-on="game.on" :style="{ '--ground': game.ground }">
            <GameLabel :game="game" />
            <div class="copy">
              <h3>{{ game.title }}</h3>
              <p class="range">{{ playerRange(game) }}</p>
              <p>{{ how[game.slug]?.[2] }}</p>
              <Button v-if="game.slug !== 'party' && !game.world" :to="`/games/${game.slug}?create=1&tv=1`" icon="mdi:television">Play on TV</Button>
              <Button :to="how[game.slug]?.[1]" :icon="game.slug === 'party' ? 'mdi:television' : game.world ? 'mdi:play' : 'mdi:account-multiple-plus'">{{ how[game.slug]?.[0] }}</Button>
            </div>
          </li>
        </ul>
        <p class="note">You get a code as soon as the room opens. Send it to your friends and start when everyone is in. The same code works for every game you play after it.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.find {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  align-items: start;
  gap: 24px clamp(32px, 7vw, 110px);
  padding-block: 28px 64px;
}
.wide,
h1 {
  grid-column: 1 / -1;
}
h1 {
  font-size: clamp(46px, 7.6vw, 112px);
}
.find p {
  font-size: 20px;
}
.find div:first-of-type > p {
  margin-bottom: 22px;
}
.find h2 {
  font-size: 24px;
  margin-bottom: 10px;
}
.start {
  font-size: clamp(28px, 3vw, 44px);
  margin-bottom: 22px;
}
ul {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}
.label {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
  border: 7px solid var(--color-paper);
  background: var(--ground);
  color: var(--on);
  overflow: hidden;
}
.label .game-label {
  aspect-ratio: auto;
}
.copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
  padding: 26px 24px 26px 20px;
}
h3 {
  font-size: clamp(22px, 2vw, 30px);
}
.range {
  font: 700 18px/1.3 var(--font-label);
  margin: 6px 0 12px;
}
.copy .btn {
  margin-top: auto;
}
.copy p:last-of-type {
  margin-bottom: 20px;
}
.note {
  padding-block: 24px 72px;
}
@media (max-width: 1150px) {
  .label {
    grid-template-columns: 1fr;
  }
  .label .game-label {
    aspect-ratio: 16 / 9;
  }
}
@media (max-width: 760px) {
  .find,
  ul {
    grid-template-columns: minmax(0, 1fr);
  }
  .find {
    padding-bottom: 48px;
    row-gap: 32px;
  }
}
</style>
