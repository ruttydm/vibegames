import { accounts } from '../utils/accounts'
import { database } from '../utils/database'

/** The site starts right away; stars and accounts follow when the database answers. */
export default defineNitroPlugin((nitro) => {
  void database.start().then(() => accounts.sweep())
  nitro.hooks.hook('close', () => database.stop())
})
