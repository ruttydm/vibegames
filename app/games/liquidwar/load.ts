import url from './engine.wasm?url'

let engine: Promise<WebAssembly.Module> | undefined

/** The battle engine, built from rust/ with `bun run engine`. */
export function loadEngine() {
  engine ??= fetch(url).then(async (response) => {
    if (!response.ok) throw new Error('The engine did not load')
    return WebAssembly.compile(await response.arrayBuffer())
  }).catch((error) => {
    engine = undefined
    throw error
  })
  return engine
}
