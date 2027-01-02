import type { Refusal } from '../../../../app/utils/accounts'
import { recheck } from '../../../utils/auralis/gate'

const STATUS: Record<Refusal, number> = {
  name: 400, taken: 409, password: 400, common: 400, wrong: 403, often: 429, busy: 503, closed: 503, out: 401,
  passkey: 403, expired: 400, last: 409, full: 409
}

/** Passkey sign-up, login, recovery, management, and account deletion. */
export default defineEventHandler(async (event) => {
  const data = await posted(event, 16384), body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const from = sender(event), token = tokenIn(getHeader(event, 'cookie'))
  const refuse = (error: Refusal) => {
    setResponseStatus(event, STATUS[error])
    return { error }
  }

  switch (getRouterParam(event, 'step')) {
    case 'begin': {
      const { deed, name, code } = body
      if (!accounts.open) return refuse('closed')
      const rp = rpOf(event)
      if (deed === 'new') {
        if (!births.allow(from)) return refuse('often')
        const out = await passkeys.beginNew(name, rp)
        return typeof out === 'string' ? refuse(out) : out
      }
      if (deed === 'login') {
        if (!doors.allow(from)) return refuse('often')
        const out = await passkeys.beginLogin(rp)
        return typeof out === 'string' ? refuse(out) : out
      }
      if (deed === 'recover') {
        if (!doors.allow(from) || !tries.allow(`${from} ${String(name).slice(0, 40).toLowerCase()}`)) return refuse('often')
        const out = await passkeys.beginRecover(name, code, rp)
        return typeof out === 'string' ? refuse(out) : out
      }
      if (deed === 'add' || deed === 'delete') {
        const account = await accounts.find(token, { sure: true })
        if (!account) return refuse(accounts.open ? 'out' : 'closed')
        if (!tries.allow('#' + account.id)) return refuse('often')
        const out = await (deed === 'add' ? passkeys.beginAdd(account, rp) : passkeys.beginDelete(account, rp))
        return typeof out === 'string' ? refuse(out) : out
      }
      return refuse('wrong')
    }

    case 'finish': {
      if (!accounts.open) return refuse('closed')
      if (!doors.allow(from)) return refuse('often')
      const { ticket, response, pocket, label } = body
      const current = token ? await accounts.find(token, { sure: true }) : undefined
      const done = await passkeys.finish(ticket, response, { account: current, label })
      if (typeof done === 'string') return refuse(done)

      if (done.kind === 'add') return { passkey: done.passkey }
      if (done.kind === 'delete') {
        void recheck(done.accountId)
        go(event)
        return {}
      }
      if (token) void accounts.logout(token)
      stay(event, done.token)
      void recheck(done.kind === 'recover' ? done.account.id : undefined)
      if (done.kind === 'new') await plays.bring(done.account, pocket)
      return { me: accounts.me(done.account), ...'code' in done && { code: done.code } }
    }

    case 'remove': {
      const account = await accounts.find(token, { sure: true })
      if (!account) return refuse(accounts.open ? 'out' : 'closed')
      if (!tries.allow('#' + account.id)) return refuse('often')
      const wrong = await passkeys.remove(account, body.id)
      if (wrong) return refuse(wrong)
      return {}
    }
  }

  throw createError({ statusCode: 404 })
})
