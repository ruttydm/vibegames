const A = ['Turbo', 'Mega', 'Stealth', 'Giga', 'Feral', 'Quantum', 'Lazy', 'Savage', 'Tiny', 'Electric', 'Soggy', 'Golden']
const B = ['Banana', 'Goose', 'Waffle', 'Hamster', 'Noodle', 'Badger', 'Pickle', 'Otter', 'Muffin', 'Llama', 'Potato', 'Moose']
const any = (l: string[]) => l[Math.floor(Math.random() * l.length)]
export const randomName = () => `${any(A)} ${any(B)}`

/** Spoken names arrive as free text; keep them short enough to read across the room. */
export function tidyName(text: string): string {
  const words = text.trim().replace(/[.,!?]+$/g, '').replace(/^(?:uh+|um+|our (?:startup|company)(?:'s name)? is|we are|it'?s called|we'?re called)\s+/i, '').split(/\s+/)
  let name = ''
  for (const w of words) if ((name + ' ' + w).trim().length <= 16) name = (name + ' ' + w).trim(); else break
  return (name || words[0]?.slice(0, 16) || '').toUpperCase()
}
