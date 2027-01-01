/**
 * Up to three copies of the site run at once (see DEPLOYMENT.md). A release starts a new copy, and whoever plays stays on the old
 * one. Every room code says in which copy the room lives: the router and every page read it from the last character.
 */
export const COPIES = ['a', 'b', 'c'] as const
export type Copy = typeof COPIES[number]

/** The copy a room lives in, from a code like LIQ-7Q2B, EVO-3F0A9 or 4C71E2 */
export const copyOf = (code: string): Copy | undefined => COPIES[parseInt(code.slice(-1), 36) % COPIES.length]

/** The address of something in one copy, past the router. Without a copy it is the one for new visitors. */
export const inCopy = (path: string, copy?: string) => (copy ? '/_v/' + copy : '') + path
