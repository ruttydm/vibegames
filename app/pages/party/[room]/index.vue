<script setup lang="ts">
import PartyShow from '~/components/party/shared/PartyShow.vue'
definePageMeta({ layout: false })
useHead({ meta: [{ name: 'robots', content: 'noindex, follow' }] })
</script>
<template><PartyShow host /></template>
