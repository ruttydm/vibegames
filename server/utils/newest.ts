import { request } from 'node:http'
import { SITE } from '../../app/utils/site'

export interface Newest { copy: string; version?: string; world?: string }

/** Which copy of the site is the newest. The router serves several sites and knows them by name, so the question has to carry ours. Undefined when it gives no answer. */
export const newest = (router: string) => new Promise<Newest | undefined>((resolve) => {
  const ask = request(router + '/api/copy', { timeout: 2000, headers: { host: new URL(SITE).host } }, (answer) => {
    let text = ''
    answer.on('data', part => text += part).on('end', () => {
      try {
        const said = JSON.parse(text)
        resolve(answer.statusCode === 200 && typeof said?.copy === 'string' ? said : undefined)
      } catch {
        resolve(undefined)
      }
    }).on('error', () => resolve(undefined))
  }).on('error', () => resolve(undefined)).on('timeout', () => {
    resolve(undefined)
    ask.destroy()
  })
  ask.end()
})
