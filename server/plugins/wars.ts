import { storeAll } from '../utils/wars'

/** Save the wars that are going on before the server stops. */
export default defineNitroPlugin((app) => {
  app.hooks.hook('close', storeAll)
})
