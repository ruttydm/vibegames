import { shutWorld } from '../utils/auralis/gate'

/** Write every hero down before the server stops. This comes before the plugin that closes the database. */
export default defineNitroPlugin((app) => {
  app.hooks.hook('close', shutWorld)
})
