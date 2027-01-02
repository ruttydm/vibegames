export interface GuideShot {
  /** File name inside public/games/[slug]/, e.g. 'guide-1.webp' */
  src: string
  width: number
  height: number
  alt: string
  caption: string
}

export interface GuideStep {
  title: string
  body: string
  shot?: GuideShot
}

export interface GuideFaq {
  question: string
  answer: string
}

export interface GuideAgents {
  heading: string
  intro: string
  items: {
    label: string
    detail: string
    code?: string
  }[]
}

export interface GameGuide {
  /** Search-friendly page title, without the " | VibeGames" suffix */
  title: string
  /** Meta description for search results and share cards */
  description: string
  /** Plain-words overview answering what it is, who it is for, how long it takes, with how many, and on which devices */
  about: string[]
  /** Numbered walkthrough from opening the page to the first win */
  steps: GuideStep[]
  /** Common mistakes beginners make */
  mistakes: string[]
  /** How multiplayer, rooms, public matches, TV or shared screens work for this game */
  together: string[]
  /** Extra instructions for AI agents, when the game exposes its own tools */
  agents?: GuideAgents
  /** Real questions with short standalone answers */
  faq: GuideFaq[]
}
