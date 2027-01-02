<script setup lang="ts">
import { GAMES } from '~/catalog'
import { CHANCES, FUSE, PRICE } from '~/utils/finds'

const n = GAMES.length
const count = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? n

usePageTheme('drawer')
useSiteMeta('About', 'What VibeGames is, how rooms and saves work, and what we don’t ask you for.')
</script>

<template>
  <article class="wrap">
    <h1>Games the size of a matchbox</h1>
    <p class="lead">
      VibeGames is a box of {{ count }} browser games. Some last two minutes, some keep you busy for a week.
      They all open straight away.
    </p>

    <div class="back" data-on="sheet">
      <div class="framed">
        <h2>On the back of the box</h2>
        <dl>
          <div>
            <dt>Price</dt>
            <dd>Free. There are no ads and nothing to buy.</dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd>You don’t need one: you get a random player name, and you can change it at the top of the page. Make an account if you want to keep your name and the sticks your games bring. We ask for a username and a password, no email. We keep those, the day you joined, where you are logged in, your achievements and the games you played: which game, when, how long, with how many people and how it went. Never with whom. We also keep your boxes and what you found in them. On your own page you can delete it all.</dd>
            <dt>What are sticks and levels?</dt>
            <dd>Every minute you play gives five sticks, won or lost. Playing to the end, winning and playing with real people each give a fifth more. Enough sticks make the next level, which others see beside your name. A level makes nobody stronger in a game.</dd>
            <dt>What are achievements?</dt>
            <dd>Things to do once and keep, like growing to 40 long in Snake or finishing a game with four real people. They are on your own page, with how far you are. Only you see them.</dd>
            <dt>What is in the boxes?</dt>
            <dd>Somewhere between every {{ FUSE[0] }} and {{ FUSE[1] }} sticks you get a box with a find in it: something small that fits in a picture of twelve, drawn in the style of its game. Of a hundred boxes {{ CHANCES.common }} hold a common find, {{ CHANCES.uncommon }} an uncommon one and {{ CHANCES.rare }} a rare one. One you already have becomes a spare, and {{ PRICE }} spares buy any find you miss. Boxes can’t be bought, they never run out, and they make nobody stronger.</dd>
          </div>
          <div>
            <dt>Saves</dt>
            <dd>Ant Colony Tycoon and EvoSim save in this browser, on this device. Clearing your browser data clears them too.</dd>
          </div>
          <div>
            <dt>Stars</dt>
            <dd>Rate a game and we keep your stars and your words, next to a random number from your browser. We don’t keep your player name, your account or your address. Everybody sees the average, and only we read the words.</dd>
          </div>
          <div>
            <dt>Counting</dt>
            <dd>We count how often each game is played a day, and how often somebody comes back to it, so the best ones can come first. Those are numbers without names: your browser remembers which games you played, and we don’t.</dd>
          </div>
          <div>
            <dt>Rooms</dt>
            <dd>A room exists while people are in it. When the last one leaves, it’s gone.</dd>
          </div>
          <div>
            <dt>Phones</dt>
            <dd>Everything plays by touch. Hold your phone upright or sideways, as you like.</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>The code is on <a class="link" href="https://github.com/ruttydm/vibegames" target="_blank" rel="noopener">GitHub</a>, built with Nuxt, canvas and a lot of WebSockets.</dd>
          </div>
          <div>
            <dt>Liquid War</dt>
            <dd>Our version follows <a class="link" href="https://ufoot.org/liquidwar/v5" target="_blank" rel="noopener">Liquid War 5</a> by Thomas Colcombet and Christian Mauduit, with its original textures and sounds, music by Tim Chadburn and maps by its players. That part is free software under the <a class="link" href="https://github.com/ruttydm/vibegames/blob/main/app/games/liquidwar/LICENSE.md" target="_blank" rel="noopener">GPL</a>.</dd>
          </div>
        </dl>
      </div>
    </div>

    <Button to="/" size="lg" icon="mdi:play">Pick a game</Button>
  </article>
</template>

<style scoped>
article {
  padding-block: 28px 80px;
}
h1 {
  font-size: clamp(38px, 6vw, 88px);
  max-width: 11em;
}
.lead {
  font-size: clamp(20px, 1.8vw, 26px);
  line-height: 1.4;
  max-width: 40ch;
  margin: 22px 0 44px;
}
.back {
  background: var(--sheet);
  padding: 8px;
  margin-bottom: 40px;
}
.framed {
  padding: clamp(4px, 2vw, 28px);
}
h2 {
  font-size: clamp(24px, 2.4vw, 34px);
  margin-bottom: 26px;
}
dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 26px clamp(28px, 4vw, 64px);
}
dt {
  font: 400 20px/1.3 var(--font-display);
  color: var(--accent);
}
dd {
  max-width: 42ch;
  margin-top: 4px;
}
</style>
