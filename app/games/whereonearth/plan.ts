import { decode } from './world'

/** A city from above, without a single name: water, parks, railways and roads in a square of 1000 by 1000 */
export type CityPlan = Record<'water' | 'parks', string[][]> & Record<'rivers' | 'big' | 'small' | 'rail', string[]>
/** What comes in, step by step */
export const STEPS = ['water', 'big', 'small', 'rest'] as const

const line = (text: string, close = '') => {
  const points = decode(text, 1)
  let d = ''
  for (let i = 0; i < points.length; i += 2) d += `${i ? 'L' : 'M'}${points[i]} ${points[i + 1]}`
  return d + close
}
/** One path per layer */
export const layers = (plan: CityPlan) => ({
  water: plan.water.map(part => part.map(ring => line(ring, 'Z')).join('')).join(''),
  parks: plan.parks.map(part => part.map(ring => line(ring, 'Z')).join('')).join(''),
  rivers: plan.rivers.map(text => line(text)).join(''), big: plan.big.map(text => line(text)).join(''),
  small: plan.small.map(text => line(text)).join(''), rail: plan.rail.map(text => line(text)).join('')
})
