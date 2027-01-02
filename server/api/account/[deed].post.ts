import type { Refusal } from '../../../app/utils/accounts'
import { recheck } from '../../utils/auralis/gate'

const STATUS: Record<Refusal, number> = {
  name: 400, taken: 409, password: 400, common: 400, wrong: 403, often: 429, busy: 503, closed: 503, out: 401,
  passkey: 400, expired: 400, last: 409, full: 409
}

/** Make an account, log in or out, get back in with the recovery code, choose a new password, or delete it all. */
export default defineEventHandler(async (event) => {
  const data = await posted(event, 8192), { name, password, pocket, code } = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const from = sender(event), token = tokenIn(getHeader(event, 'cookie'))
  const refuse = (error: Refusal) => {
    setResponseStatus(event, STATUS[error])
    return { error }
  }
  switch (getRouterParam(event, 'deed')) {
    case 'new':
    case 'recover':
    case 'login': {
      const deed = getRouterParam(event, 'deed'), fresh = deed === 'new'
      if (!accounts.open) return refuse('closed')
      if (fresh ? !births.allow(from) : !doors.allow(from) || !tries.allow(`${from} ${String(name).slice(0, 40).toLowerCase()}`)) return refuse('often')
      const done = await (fresh ? accounts.create(name, password) : deed === 'recover' ? accounts.recover(name, code, password) : accounts.login(name, password))
      if (typeof done === 'string') return refuse(done)
      // Whoever was logged in here before is not any more.
      if (token) void accounts.logout(token)
      stay(event, done.token)
      void recheck()
      if (fresh) await plays.bring(done.account, pocket)
      return { me: accounts.me(done.account), ...done.code && { code: done.code } }
    }
    case 'logout':
      // Without the database the browser forgets, and the server will once nobody uses it for a year.
      if (token) await accounts.logout(token)
      void recheck()
      go(event)
      return {}
    case 'password':
    case 'code':
    case 'delete': {
      const account = await accounts.find(token, { sure: true })
      if (!account) return refuse(accounts.open ? 'out' : 'closed')
      if (!tries.allow('#' + account.id)) return refuse('often')
      if (getRouterParam(event, 'deed') === 'password') {
        const done = await accounts.change(token!, account, password)
        if (typeof done === 'string') return refuse(done)
        void recheck(account.id)
        return done
      }
      if (getRouterParam(event, 'deed') === 'code') {
        const code = await accounts.spare(account)
        return code ? { me: accounts.me(account), code } : refuse('closed')
      }
      const wrong = await accounts.remove(account, password)
      if (wrong) return refuse(wrong)
      void recheck(account.id)
      go(event)
      return {}
    }
  }
  throw createError({ statusCode: 404 })
})
