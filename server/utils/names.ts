/** What a player called themselves, tidied up. */
export const guestName = (value: unknown) =>
  (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 20) : '') || 'Player'

/** Never part of an innocent name */
const ANYWHERE = [
  'nigger', 'nigga', 'faggot', 'fuck', 'hitler', 'rapist', 'pedophil', 'paedophil', 'pedofiel', 'childporn', 'kinderporn', 'motherf', 'bitch', 'whore',
  'wetback', 'siegheil', 'heilhit', 'holocaust', 'gaskamer', 'kutwijf', 'kankerl', 'kankerh', 'hoerenj', 'hurensohn', 'schlampe', 'salope', 'encule', 'jizz', 'killyour', 'killjews'
]
/** Only on their own, because they also hide in good names, like Scunthorpe */
const ALONE = [
  'cunt', 'kike', 'spic', 'chink', 'gook', 'coon', 'paki', 'tranny', 'retard', 'fag', 'dyke', 'rape', 'raper', 'nazi', 'nazis', 'nonce', 'pedo', 'paedo', 'slut', 'shit', 'penis', 'vagina', 'cock',
  'pussy', 'porn', 'cum', 'anal', 'wank', 'wanker', 'twat', 'hoer', 'kut', 'lul', 'kanker', 'neger', 'flikker', 'mongool', 'pute', 'fotze', 'kkk'
]
const LOOKS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', '$': 's', '!': 'i' }
const plain = (name: string) => name.normalize('NFKD').toLowerCase().replace(/[013457@$!]/g, sign => LOOKS[sign]!).replace(/[^a-z\s]/g, '')

/** A name that strangers get to see. The worst words make way. */
export function publicName(value: unknown) {
  const name = guestName(value), words = plain(name.replace(/[._-]/g, ' ')).split(/\s+/), joined = plain(name).replace(/\s/g, '')
  // Drawn out, as in fuuuck. Niger is a country, so a double letter never counts as one.
  const single = joined.replace(/(.)\1+/g, '$1'), double = joined.replace(/(.)\1{2,}/g, '$1$1')
  const bad = ANYWHERE.some(word => joined.includes(word) || single.includes(word) || double.includes(word))
    || [...words, joined].some(word => ALONE.includes(word))
  return bad ? 'Player' : name
}
