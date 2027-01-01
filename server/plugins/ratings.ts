import { ratings } from '../utils/ratings'

/** The site starts right away; the stars follow when the database answers. */
export default defineNitroPlugin((nitro) => {
  void ratings.start()
  nitro.hooks.hook('close', () => ratings.stop())
})
