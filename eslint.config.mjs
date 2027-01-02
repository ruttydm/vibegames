// @ts-check
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import withNuxt from './.nuxt/eslint.config.mjs'

/** Files audited to render only static/sanitized SVG or game art via v-html (never player input). */
const AUDITED_SAFE_V_HTML_FILES = [
  'app/components/brand/FindPicture.vue',
  'app/games/gutfeeling/GutPicture.vue'
]

for (const file of AUDITED_SAFE_V_HTML_FILES) {
  if (!existsSync(resolve(import.meta.dirname, file))) {
    throw new Error(`eslint.config.mjs: AUDITED_SAFE_V_HTML_FILES lists missing file "${file}". Remove stale allowlist entries.`)
  }
}

export default withNuxt(
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    }
  },
  {
    files: ['app/components/ui/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off' }
  },
  {
    files: AUDITED_SAFE_V_HTML_FILES,
    rules: { 'vue/no-v-html': 'off' }
  },
  {
    files: ['app/components/**/*.{ts,vue}', 'app/pages/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: '~/finds', message: 'Use ~/finds/load to lazy-load one picture at a time.' },
          { name: '~/finds/index', message: 'Use ~/finds/load to lazy-load one picture at a time.' },
          { name: '~/games/whereonearth/countries', message: 'Server-only data; never import into client code.' },
          { name: '~/games/whereonearth/cities', message: 'Server-only data; never import into client code.' }
        ]
      }]
    }
  }
)
