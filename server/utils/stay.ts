import type { H3Event } from 'h3'

const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' } as const

/** Stay logged in. Scripts can't read the cookie, and other websites can't use it. */
export const stay = (event: H3Event, token: string) => setCookie(event, COOKIE, token, { ...COOKIE_OPTIONS, maxAge: 400 * 86400 })
export const go = (event: H3Event) => deleteCookie(event, COOKIE, COOKIE_OPTIONS)
