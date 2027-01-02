<script setup lang="ts">
const { look } = useAccount()
onMounted(look)
</script>

<template>
  <NuxtLayout>
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </NuxtLayout>
  <AccountDialog />
  <OpenPack />
</template>
