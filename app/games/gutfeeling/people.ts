import { pick, type Random } from './cast'
import type { Draft } from './question'

/** Everybody says yes or no in secret, then guesses how many said yes. Nobody's answer is ever shown. */
export const SECRETS = [
  'Have you ever pretended to be on the phone to avoid somebody?',
  'Have you ever waved back at somebody who was waving at somebody else?',
  'Have you eaten something off the floor this month?',
  'Do you sing in the shower?',
  'Have you ever looked up your own name on the internet?',
  'Have you ever blamed a smell on the dog, or on somebody else?',
  'Did you take your phone to the toilet today?',
  'Have you ever given away a present that you got from somebody else?',
  'Have you ever laughed at a joke that you didn’t get?',
  'Have you ever fallen asleep in a cinema or a theatre?',
  'Do you talk to animals as if they answer?',
  'Have you ever walked into a glass door?',
  'Do you have more than a thousand unread emails?',
  'Is there a hole in one of your socks right now?',
  'Have you ever cried at a cartoon?',
  'Have you ever forgotten the name of somebody in this room?',
  'Have you ever said “you too” when the waiter told you to enjoy your meal?',
  'Have you pushed a door that said “pull” this week?',
  'Could you eat a whole pizza right now?',
  'Have you ever eaten a whole tub of ice cream in one go?',
  'Have you ever worn your clothes inside out for a whole day?',
  'Do you sometimes check the lock twice?',
  'Have you ever called a teacher “mum” or “dad”?',
  'Have you ever practised a phone call before you made it?',
  'Did you ever take the biggest piece and act surprised?',
  'Have you ever been locked out of your own home?',
  'Do you still know a dance from when you were twelve?',
  'Have you ever said sorry to a piece of furniture?',
  'Have you ever sent a message about somebody to that same person?',
  'Do you believe that you are a better driver or cyclist than most?',
  'Have you ever finished somebody else’s chips without asking?',
  'Have you just guessed every answer in this game so far?'
]
/** Everybody points at somebody. You score when most people pointed at the same one. */
export const WHO = [
  'Who would survive the longest on a desert island?',
  'Who would laugh at the wrong moment?',
  'Who could get lost in their own street?',
  'Who would make friends with a pigeon?',
  'Who could burn water?',
  'Who would win a staring contest with a cat?',
  'Who would be late for their own birthday?',
  'Who could talk their way out of a parking ticket?',
  'Who takes the last slice without asking?',
  'Who would end up with seven cats?',
  'Who would cry at the wedding of strangers?',
  'Who would join a marching band by accident?',
  'Who would be the first to befriend the aliens?',
  'Who would fall asleep on a roller coaster?',
  'Who has the strangest things in their bag?',
  'Who would read the manual first?',
  'Who would win an argument with a parrot?',
  'Who could live on snacks for a year?',
  'Who would open a museum of something useless?',
  'Who would fall for a magic trick twice?',
  'Who would be the best secret agent?',
  'Who would be the worst secret agent?',
  'Who would dance first, without music?',
  'Who would adopt a goose?',
  'Who would bring a suitcase for one night?',
  'Who thinks that they won this round?'
]
export const COMPANY = 3

/** How many said yes? The answer comes when everybody has spoken. */
export function secret(random: Random): Draft {
  const confess = pick(random, SECRETS)
  return { confess, ask: 'How many said yes?', input: { t: 'number', unit: 'said yes' }, answer: 0, scale: { plain: 3 }, truth: '', why: 'Nobody will ever know who.', seconds: 15, key: confess }
}
export function who(random: Random, names: string[]): Draft {
  const ask = pick(random, WHO)
  return { ask, input: { t: 'choice', options: names }, answer: 0, truth: '', seconds: 18, key: ask }
}
