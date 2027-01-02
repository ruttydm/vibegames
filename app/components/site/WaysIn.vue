<template>
  <div class="ways">
    <section class="code" data-on="ink">
      <h3>I have a code</h3>
      <p>Type it as your friend sees it. It opens the right game by itself.</p>
      <CodeForm />
    </section>
    <section data-on="sheet">
      <h3>We have a TV</h3>
      <p>The TV shows the game and your phones are the controllers. Everybody scans one code, once.</p>
      <Button to="/tv" icon="mdi:television">Start on this screen</Button>
    </section>
    <section data-on="sheet">
      <h3>Everybody on their own screen</h3>
      <p>One code for the whole evening. You go from game to game together and vote for the next one.</p>
      <Button to="/night" variant="line" icon="mdi:account-multiple-plus">Start a game night</Button>
    </section>
  </div>
</template>

<style scoped>
.ways {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(12px, 1.5vw, 22px);
}
section {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  padding: clamp(18px, 2vw, 28px);
  color: var(--on);
  background: var(--sheet);
  border: 2px solid var(--line);
  border-radius: 12px;
}
.code {
  background: var(--color-sulphur);
}
h3 {
  font-size: clamp(21px, 1.8vw, 27px);
}
p {
  margin-bottom: auto;
  padding-bottom: 10px;
}
@media (max-width: 860px) {
  .ways {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
