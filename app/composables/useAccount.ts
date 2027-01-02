import {
  WebAuthnAbortService,
  WebAuthnError,
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON
} from '@simplewebauthn/browser'
import { NAME, SHORTEST, checkPassword, type AccountKeysInfo, type Me, type PasskeyInfo, type Refusal } from '~/utils/accounts'

const WORDS: Record<Refusal | 'lost', string> = {
  name: 'Use 3 to 16 letters, numbers, - or _. Some names are not allowed.',
  taken: 'Somebody already has that name. Try another one.',
  password: `Use at least ${SHORTEST} characters.`,
  common: 'That’s one of the first passwords people guess. Try a few words together.',
  wrong: 'That name and that password don’t go together.',
  often: 'That was a lot of tries. Wait ten minutes and try again.',
  busy: 'A lot of people are at the door. Try again in a moment.',
  closed: 'Accounts are closed for a moment. You can still play everything.',
  out: 'You are not logged in here any more.',
  passkey: 'That passkey didn’t work. Try again, or use another way in.',
  expired: 'That took too long. Try again.',
  last: 'Add another passkey or a password before removing your only way in.',
  full: 'You already have ten passkeys on this account. Remove one first.',
  lost: 'That didn’t get through. Check your connection and try again.'
}
export type Door = 'name' | 'new' | 'login' | 'lost' | 'code'
export type PasskeyOutcome = { ok: true } | { ok: false; cancelled?: boolean; reason?: Refusal; text?: string }
export type AddPasskeyOutcome = { ok: true; passkey: PasskeyInfo } | { ok: false; cancelled?: boolean; reason?: Refusal; text?: string }

/** Shared across callers of useAccount(): bumped whenever a passkey ceremony is cancelled. */
let ceremony = 0

function defaultPasskeyLabel(): string {
  if (!import.meta.client) return 'Passkey'
  const ua = navigator.userAgent || ''
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return 'Android'
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/CrOS/i.test(ua)) return 'Chromebook'
  if (/Linux/i.test(ua)) return 'Linux'
  return 'Passkey'
}

function classifyBrowserError(error: unknown): { cancelled?: boolean; text?: string } {
  const code = error instanceof WebAuthnError ? error.code : undefined
  const name = error instanceof Error ? error.name : ''
  if (code === 'ERROR_CEREMONY_ABORTED' || name === 'AbortError' || name === 'NotAllowedError') {
    return { cancelled: true }
  }
  if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' || name === 'InvalidStateError') {
    return { text: 'This device already has a passkey for your account.' }
  }
  return { text: 'Your browser couldn’t use a passkey here. Try again, or use a password instead.' }
}

/** An account with a passkey or a password. Nobody needs one; while the server can't keep them, nothing offers one. */
export function useAccount() {
  const { account, known, setAccount, initPlayer } = usePlayer()
  const open = useState('accounts-open', () => false)
  const { pocket, emptyPocket } = usePlays()
  /** Which form is on the screen */
  const door = useState<Door | undefined>('account-door', () => undefined)
  /** A recovery code that was just made: we show it once, and the server can't show it again. */
  const code = useState<string | undefined>('account-code', () => undefined)
  /** Whether this browser can create and use passkeys. Checked on the client to avoid SSR mismatch. */
  const passkeysReady = useState('passkeys-ready', () => false)
  const autofillReady = useState('passkeys-autofill', () => false)
  const keys = useState<AccountKeysInfo | undefined>('account-keys', () => undefined)

  function detectPasskeys() {
    if (!import.meta.client) return
    passkeysReady.value = browserSupportsWebAuthn()
    if (passkeysReady.value) {
      void browserSupportsWebAuthnAutofill().then((yes) => {
        autofillReady.value = yes
      }).catch(() => {
        autofillReady.value = false
      })
    }
  }

  function serverReason(error: unknown): Refusal | undefined {
    return (error as { data?: { error?: Refusal } })?.data?.error
  }

  function failFromServer(error: unknown, overrides?: Partial<Record<Refusal, string>>): { ok: false; reason?: Refusal; text: string } {
    const reason = serverReason(error)
    if (reason === 'out') {
      setAccount()
      keys.value = undefined
    }
    const text = (reason && overrides?.[reason]) ?? WORDS[reason ?? 'lost'] ?? WORDS.lost
    return { ok: false, reason, text }
  }

  /** Ask who we are, once for every visit. */
  async function look() {
    initPlayer()
    detectPasskeys()
    try {
      const news = await $fetch<{ open: boolean; me?: Me }>('/api/me')
      open.value = news.open
      // While the database is away the server doesn't know us, but we still do.
      if (news.open || news.me) setAccount(news.me)
    } catch {
      open.value = false
    }
  }

  /** Why it didn't work, in words, or nothing when it did. */
  async function post(deed: 'new' | 'login' | 'recover' | 'logout' | 'password' | 'code' | 'delete', body: object = {}) {
    try {
      const { me, code: fresh } = await $fetch<{ me?: Me; code?: string }>(`/api/account/${deed}`, { method: 'POST', retry: 0, body })
      if (fresh) code.value = fresh
      if (me) setAccount(me)
      else if (deed !== 'password') {
        setAccount()
        keys.value = undefined
      }
      if (deed === 'password' && keys.value) keys.value = { ...keys.value, hasPassword: true }
      if (deed === 'new' || deed === 'login' || deed === 'recover') keys.value = undefined
    } catch (error) {
      const reason = serverReason(error)
      if (reason === 'out') {
        setAccount()
        keys.value = undefined
      }
      return WORDS[reason ?? 'lost'] ?? WORDS.lost
    }
  }

  function abortPasskey() {
    ceremony++
    if (import.meta.client) WebAuthnAbortService.cancelCeremony()
  }

  async function loadKeys(): Promise<string | undefined> {
    const name = account.value?.name
    if (!name) return
    try {
      const loaded = await $fetch<AccountKeysInfo>('/api/account/keys', { retry: 0 })
      if (account.value?.name === name) keys.value = loaded
    } catch (error) {
      if (account.value?.name === name) return failFromServer(error).text
    }
  }

  async function signUpWithPasskey(name: string, label?: string): Promise<PasskeyOutcome> {
    const trimmed = name.trim()
    if (!NAME.test(trimmed)) return { ok: false, reason: 'name', text: WORDS.name }
    abortPasskey()
    const turn = ceremony
    let begun: { ticket: string; options: PublicKeyCredentialCreationOptionsJSON }
    try {
      begun = await $fetch(ownUrl('/api/account/passkey/begin'), { method: 'POST', retry: 0, body: { deed: 'new', name: trimmed } })
    } catch (error) {
      return failFromServer(error)
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    let response
    try {
      response = await startRegistration({ optionsJSON: begun.options })
    } catch (error) {
      return { ok: false, ...classifyBrowserError(error) }
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    try {
      const done = await $fetch<{ me: Me; code?: string }>(ownUrl('/api/account/passkey/finish'), {
        method: 'POST',
        retry: 0,
        body: { ticket: begun.ticket, response, pocket: pocket.value, label: label || defaultPasskeyLabel() }
      })
      if (done.code) code.value = done.code
      setAccount(done.me)
      keys.value = undefined
      emptyPocket()
      return { ok: true }
    } catch (error) {
      return failFromServer(error)
    }
  }

  async function logInWithPasskey({ autofill = false } = {}): Promise<PasskeyOutcome> {
    if (!autofill) abortPasskey()
    const turn = ceremony
    let begun: { ticket: string; options: PublicKeyCredentialRequestOptionsJSON }
    try {
      begun = await $fetch(ownUrl('/api/account/passkey/begin'), { method: 'POST', retry: 0, body: { deed: 'login' } })
    } catch (error) {
      return failFromServer(error)
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    let response
    try {
      response = await startAuthentication({ optionsJSON: begun.options, useBrowserAutofill: autofill })
    } catch (error) {
      return { ok: false, ...classifyBrowserError(error) }
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    try {
      const done = await $fetch<{ me: Me }>(ownUrl('/api/account/passkey/finish'), {
        method: 'POST',
        retry: 0,
        body: { ticket: begun.ticket, response }
      })
      setAccount(done.me)
      keys.value = undefined
      return { ok: true }
    } catch (error) {
      return failFromServer(error, {
        passkey: 'We don’t recognise that passkey. It may have been removed, or belong to a deleted account.'
      })
    }
  }

  async function recoverWithPasskey(name: string, recoveryCode: string, label?: string): Promise<PasskeyOutcome> {
    abortPasskey()
    const turn = ceremony
    let begun: { ticket: string; options: PublicKeyCredentialCreationOptionsJSON }
    try {
      begun = await $fetch(ownUrl('/api/account/passkey/begin'), {
        method: 'POST',
        retry: 0,
        body: { deed: 'recover', name: name.trim(), code: recoveryCode }
      })
    } catch (error) {
      return failFromServer(error, { wrong: 'That name and that code don’t go together.' })
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    let response
    try {
      response = await startRegistration({ optionsJSON: begun.options })
    } catch (error) {
      return { ok: false, ...classifyBrowserError(error) }
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    try {
      const done = await $fetch<{ me: Me; code?: string }>(ownUrl('/api/account/passkey/finish'), {
        method: 'POST',
        retry: 0,
        body: { ticket: begun.ticket, response, label: label || defaultPasskeyLabel() }
      })
      if (done.code) code.value = done.code
      setAccount(done.me)
      keys.value = undefined
      return { ok: true }
    } catch (error) {
      return failFromServer(error, { wrong: 'That name and that code don’t go together.' })
    }
  }

  async function addPasskey(label?: string): Promise<AddPasskeyOutcome> {
    abortPasskey()
    const turn = ceremony
    let begun: { ticket: string; options: PublicKeyCredentialCreationOptionsJSON }
    try {
      begun = await $fetch(ownUrl('/api/account/passkey/begin'), { method: 'POST', retry: 0, body: { deed: 'add' } })
    } catch (error) {
      return failFromServer(error)
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    let response
    try {
      response = await startRegistration({ optionsJSON: begun.options })
    } catch (error) {
      return { ok: false, ...classifyBrowserError(error) }
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    try {
      const { passkey } = await $fetch<{ passkey: PasskeyInfo }>(ownUrl('/api/account/passkey/finish'), {
        method: 'POST',
        retry: 0,
        body: { ticket: begun.ticket, response, label: label || defaultPasskeyLabel() }
      })
      if (keys.value) keys.value = { ...keys.value, passkeys: [...keys.value.passkeys, passkey] }
      return { ok: true, passkey }
    } catch (error) {
      return failFromServer(error)
    }
  }

  async function removePasskey(id: string): Promise<string | undefined> {
    try {
      await $fetch('/api/account/passkey/remove', { method: 'POST', retry: 0, body: { id } })
      if (keys.value) keys.value = { ...keys.value, passkeys: keys.value.passkeys.filter(p => p.id !== id) }
    } catch (error) {
      return failFromServer(error, { wrong: 'That passkey is already gone.' }).text
    }
  }

  async function deleteWithPasskey(): Promise<PasskeyOutcome> {
    abortPasskey()
    const turn = ceremony
    let begun: { ticket: string; options: PublicKeyCredentialRequestOptionsJSON }
    try {
      begun = await $fetch(ownUrl('/api/account/passkey/begin'), { method: 'POST', retry: 0, body: { deed: 'delete' } })
    } catch (error) {
      return failFromServer(error, { passkey: 'This account doesn’t have a passkey to confirm with.' })
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    let response
    try {
      response = await startAuthentication({ optionsJSON: begun.options })
    } catch (error) {
      return { ok: false, ...classifyBrowserError(error) }
    }
    if (turn !== ceremony) return { ok: false, cancelled: true }
    try {
      await $fetch(ownUrl('/api/account/passkey/finish'), {
        method: 'POST',
        retry: 0,
        body: { ticket: begun.ticket, response }
      })
      setAccount()
      keys.value = undefined
      return { ok: true }
    } catch (error) {
      return failFromServer(error, { passkey: 'That passkey didn’t match this account.' })
    }
  }

  return {
    open, door, account, known, code, keys, passkeysReady, autofillReady, look,
    /** What is wrong with these, before the server sees them */
    check: (name: string, password: string) => {
      const wrong = NAME.test(name) ? checkPassword(name, password) : 'name'
      return wrong && { wrong, text: WORDS[wrong] }
    },
    checkName: (name: string) => NAME.test(name) ? undefined : WORDS.name,
    signUp: async (name: string, password: string) => {
      const problem = await post('new', { name, password, pocket: pocket.value })
      if (!problem) emptyPocket()
      return problem
    },
    logIn: (name: string, password: string) => post('login', { name, password }),
    /** Back in with the recovery code, and a new password */
    recover: async (name: string, recoveryCode: string, password: string) => {
      const problem = await post('recover', { name, code: recoveryCode, password })
      return problem === WORDS.wrong ? 'That name and that code don’t go together.' : problem
    },
    signUpWithPasskey,
    logInWithPasskey,
    recoverWithPasskey,
    abortPasskey,
    loadKeys,
    addPasskey,
    removePasskey,
    deleteWithPasskey,
    defaultPasskeyLabel,
    makeCode: () => post('code'),
    logOut: () => post('logout'),
    /** A new password also brings a new recovery code, because somebody may have made one with the old password. */
    setPassword: (password: string) => post('password', { password }),
    remove: async (password: string) => {
      const problem = await post('delete', { password })
      return problem === WORDS.wrong ? 'That’s not your password.' : problem
    }
  }
}
