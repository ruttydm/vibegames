<template>
  <span class="wordmark">
    <!-- Two matches crossing make the V -->
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <g transform="rotate(-24 20 40)"><path d="M17 12h6v27h-6z" fill="#eec88c" stroke="#151a2e" stroke-width="1.500" /><ellipse cx="20" cy="8" rx="6" ry="7.500" fill="#d92b1e" stroke="#151a2e" stroke-width="1.500" /></g>
      <g transform="rotate(24 20 40)"><path d="M17 12h6v27h-6z" fill="#eec88c" stroke="#151a2e" stroke-width="1.500" /><ellipse cx="20" cy="8" rx="6" ry="7.500" fill="#d92b1e" stroke="#151a2e" stroke-width="1.500" /></g>
    </svg>
    <span>VibeGames</span>
  </span>
</template>

<style scoped>
.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  font: 400 1em/1 var(--font-display);
  letter-spacing: -0.02em;
}
svg {
  height: 1.7em;
  overflow: visible;
}
</style>
