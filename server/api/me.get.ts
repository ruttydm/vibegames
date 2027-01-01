/** Who this browser is logged in as, and whether accounts work at the moment. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const token = tokenIn(getHeader(event, 'cookie')), account = await accounts.find(token)
  // Browsers forget a cookie after 400 days; every visit starts those days again.
  if (token && account) stay(event, token)
  return { open: accounts.open, me: account && accounts.me(account) }
})
