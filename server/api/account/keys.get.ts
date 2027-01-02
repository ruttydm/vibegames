/** Passkeys and password state for the logged-in account, shown on /me. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const account = await accounts.find(tokenIn(getHeader(event, 'cookie')), { sure: true })
  if (!account) {
    setResponseStatus(event, accounts.open ? 401 : 503)
    return { error: accounts.open ? 'out' : 'closed' }
  }
  const info = await passkeys.list(account)
  if (!info) {
    setResponseStatus(event, 503)
    return { error: 'closed' }
  }
  return info
})
