import type { Opened, Shelf, Swapped } from '~/utils/finds'

/** Boxes, finds and pictures of whoever is logged in. The server has them; this only shows them. */
export function useFinds() {
  const { account } = usePlayer()
  const shelf = useState<Shelf | undefined>('shelf', () => undefined)
  /** The game whose box lies on the screen, ready to open */
  const unboxing = useState<string | undefined>('unboxing', () => undefined)

  /** Nothing when the server can't say; then there is nothing to show either. */
  async function load() {
    try {
      shelf.value = account.value ? await $fetch<Shelf>('/api/finds') : undefined
    } catch {
      shelf.value = undefined
    }
  }
  const post = <T>(deed: string, body: object = {}) => $fetch<T>(`/api/finds/${deed}`, { method: 'POST', retry: 0, body })
  /** Change something. Nothing comes back when that didn't work. */
  async function change<T extends object>(deed: 'swap' | 'table' | 'stamp', body: object) {
    try {
      return await post<T>(deed, body)
    } catch {
      return undefined
    } finally {
      await load()
    }
  }

  return {
    shelf, unboxing, load,
    /** What was in the next box, `none` when there is none any more, or nothing when it didn't get through */
    open: async (): Promise<Opened | 'none' | undefined> => {
      try {
        return await post<Opened>('open')
      } catch (error) {
        return (error as { statusCode?: number }).statusCode === 409 ? 'none' : undefined
      }
    },
    swap: (find: string) => change<Swapped>('swap', { find }),
    choose: (picture: string) => change('table', { picture }),
    wear: (find: string | null) => change('stamp', { find })
  }
}
