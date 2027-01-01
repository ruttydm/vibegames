import type { Worn } from '~/utils/levels'

/** What the people in this room wear beside their name, by their number in it. The server says so; a guest wears nothing. */
export const useWorn = () => useState<Record<number, Worn | undefined>>('worn', () => ({}))
