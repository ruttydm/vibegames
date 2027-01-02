import { accounts } from '../utils/accounts'
import { charts } from '../utils/charts'
import { database } from '../utils/database'
import { plays } from '../utils/plays'

/** The site starts right away; stars and accounts follow when the database answers. */
export default defineNitroPlugin((nitro) => {
  void database.start().then(() => Promise.all([accounts.sweep(), charts.look()]))
  const broom = setInterval(() => plays.sweep(), 60000)
  broom.unref?.()
  nitro.hooks.hook('close', async () => {
    clearInterval(broom)
    await plays.stop()
    await database.stop()
  })
})
