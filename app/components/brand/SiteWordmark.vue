<template>
  <span class="wordmark">
    <!-- Two cards fanned out make the V. public/favicon.svg and scripts/share.ts draw the same. -->
    <svg viewBox="0 0 44 40" aria-hidden="true">
      <g stroke="#151a2e" stroke-width="2.500">
        <rect x="13" y="3" width="17" height="27" rx="3.500" fill="#d92b1e" transform="rotate(-22 21.500 36)" />
        <rect x="14" y="3" width="17" height="27" rx="3.500" fill="#ffcf21" transform="rotate(22 22.500 36)" />
      </g>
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
