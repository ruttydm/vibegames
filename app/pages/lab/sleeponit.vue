<script setup lang="ts">
/** The first version of Sleep on It, to find out whether it is fun. Nothing on the site links here yet. */
useSeoMeta({ title: 'Sleep on It | VibeGames', robots: 'noindex' })
</script>

<template>
  <PlayStage title="Sleep on It" @exit="navigateTo('/')">
    <LazySleepOnItGame />
  </PlayStage>
</template>
