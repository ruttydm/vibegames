import type { Crime, Feature } from './rules'

export const ICON: Record<Feature, string> = { chat: 'mdi:chat', viral: 'mdi:bullhorn', video: 'mdi:video', pay: 'mdi:credit-card', login: 'mdi:lock', ai: 'mdi:brain' }
export const PROOF: Record<Crime, string> = { burglary: 'mdi:shoe-print', robots: 'mdi:robot-angry', patent: 'mdi:certificate', promise: 'mdi:hand-extended' }
