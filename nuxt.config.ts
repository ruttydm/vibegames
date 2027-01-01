import tailwindcss from '@tailwindcss/vite'
import { SITE } from './app/utils/site'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'VibeGames: small games, open one and play',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Free browser games for one to ten players. Snake, Asteroids, Liquid War, a moon lander, an ant colony, an evolution lab, a tiny Waterloo, a potato war under a hill, a space war on real orbits, a war for your AI agent, pirate poker, an IQ test, a guessing party, chess with too many rules, a Grand Prix for snails, poker for matches, junk that flies from phone to phone and a New Year’s party. No account, no download.' },
        { name: 'author', content: 'VibeGames' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'VibeGames' },
        { property: 'og:image', content: SITE + '/og-image.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  },

  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    '@nuxt/icon'
  ],

  // Which copy of the site this is, and its commit (see DEPLOYMENT.md). Only production sets them: NUXT_PUBLIC_COPY and VERSION.
  runtimeConfig: { public: { copy: '', version: '' } },

  css: ['~/assets/css/main.css'],

  components: {
    dirs: [
      { path: '~/components/ui', pathPrefix: false },
      { path: '~/components/layout', pathPrefix: false },
      { path: '~/components/game', pathPrefix: false },
      { path: '~/components/brand', pathPrefix: false },
      { path: '~/components/site', pathPrefix: false },
      { path: '~/components/play', pathPrefix: false },
      { path: '~/components/party/shared', prefix: 'PartyShared' },
    ]
  },

  fonts: {
    defaults: { subsets: ['latin', 'latin-ext'] },
    families: [
      { name: 'Dela Gothic One', provider: 'google' },
      { name: 'Sofia Sans', provider: 'google', weights: ['400 800'] },
      { name: 'Sofia Sans Condensed', provider: 'google', weights: ['400 800'] },
      { name: 'Bowlby One', provider: 'google' },
      { name: 'Archivo', provider: 'google', weights: ['700 900'] },
      { name: 'Pixelify Sans', provider: 'google', weights: ['400 700'] },
      { name: 'Jersey 20', provider: 'google' }
    ]
  },

  vite: {
    plugins: [tailwindcss()]
  },

  nitro: {
    experimental: {
      websocket: true
    }
  }
})