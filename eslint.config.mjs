// @ts-check
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import withNuxt from './.nuxt/eslint.config.mjs'

/** Files audited to render only static/sanitized SVG or game art via v-html (never player input). */
const AUDITED_SAFE_V_HTML_FILES = [
  'app/components/brand/FindPicture.vue',
  'app/games/gutfeeling/GutPicture.vue'
]

const WHEREONEARTH_SERVER_ONLY = [
  'app/games/whereonearth/countries.ts',
  'app/games/whereonearth/cities.ts',
  'app/games/whereonearth/engine.ts',
  'app/games/whereonearth/questions.ts',
  'app/games/whereonearth/places.ts',
  'app/games/whereonearth/mind.ts'
]

for (const file of [...AUDITED_SAFE_V_HTML_FILES, ...WHEREONEARTH_SERVER_ONLY]) {
  if (!existsSync(resolve(import.meta.dirname, file))) {
    throw new Error(`eslint.config.mjs: allowlist references missing file "${file}". Remove stale entries.`)
  }
}

const FINDS_MSG = 'Use ~/finds/load to lazy-load one picture at a time.'
const FINDS_INDEX_PATHS = [
  '~/finds', '~/finds/', '~/finds/index', '~/finds/index.ts', '~/finds/index.js',
  '@/finds', '@/finds/', '@/finds/index', '@/finds/index.ts', '@/finds/index.js',
  '../finds', '../finds/', '../finds/index', '../finds/index.ts',
  '../../finds', '../../finds/', '../../finds/index', '../../finds/index.ts',
  '../../../finds', '../../../finds/', '../../../finds/index', '../../../finds/index.ts'
].map(name => ({ name, message: FINDS_MSG }))

const WHEREONEARTH_PATTERN = {
  group: [
    '**/games/whereonearth/countries*',
    '**/games/whereonearth/cities*',
    '**/games/whereonearth/engine*',
    '**/games/whereonearth/questions*',
    '**/games/whereonearth/places*',
    '**/games/whereonearth/mind*'
  ],
  message: 'Server-only Where on Earth data; never import into client code.'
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
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/finds/**', ...WHEREONEARTH_SERVER_ONLY],
    rules: {
      'no-restricted-imports': ['error', { paths: FINDS_INDEX_PATHS, patterns: [WHEREONEARTH_PATTERN] }]
    }
  },
  {
    files: ['app/games/whereonearth/**/*.{ts,vue}'],
    ignores: WHEREONEARTH_SERVER_ONLY,
    rules: {
      'no-restricted-imports': ['error', {
        paths: FINDS_INDEX_PATHS,
        patterns: [
          WHEREONEARTH_PATTERN,
          {
            group: ['./countries*', './cities*', './engine*', './questions*', './places*', './mind*'],
            message: 'Server-only Where on Earth data; never import into client code.'
          }
        ]
      }]
    }
  }
)
