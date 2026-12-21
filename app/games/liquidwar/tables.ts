// SPDX-License-Identifier: GPL-2.0-or-later
// Tables from Liquid War 5 (fighter.c, army.c). See LICENSE.md in this folder.

export const DIRS = 12
export const NNE = 0, NE = 1, ENE = 2, ESE = 3, SE = 4, SSE = 5, SSW = 6, SW = 7, WSW = 8, WNW = 9, NW = 10, NNW = 11

export const DIR_X = [0, 1, 1, 1, 1, 0, 0, -1, -1, -1, -1, 0]
export const DIR_Y = [-1, -1, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1]

/** Directions that spread the gradient from the first cell to the last; the others run backwards. */
export const FORWARD = [false, false, true, true, true, true, true, true, false, false, false, false]

/** For each preferred direction, the five directions a fighter tries. The two tables alternate. */
export const TRIES = [
  [
    [NNE, NE, NW, ENE, WNW], [NE, ENE, NNE, SE, NW], [ENE, NE, SE, NNE, SSE], [ESE, SE, NE, SSE, NNE],
    [SE, SSE, ESE, SW, NE], [SSE, SE, SW, ESE, WSW], [SSW, SW, SE, WSW, ESE], [SW, WSW, SSW, NW, SE],
    [WSW, SW, NW, SSW, NNW], [WNW, NW, SW, NNW, SSE], [NW, NNW, WNW, NE, SW], [NNW, NW, NE, WNW, ENE]
  ],
  [
    [NNE, NE, NW, ENE, WNW], [NE, NNE, ENE, NW, SE], [ENE, NE, SE, NNE, SSE], [ESE, SE, NE, SSE, NNE],
    [SE, ESE, SSE, NE, SW], [SSE, SE, SW, ESE, WSW], [SSW, SW, SE, WSW, ESE], [SW, SSW, WSW, SE, NW],
    [WSW, SW, NW, SSW, NNW], [WNW, NW, SW, NNW, SSE], [NW, WNW, NNW, SW, NE], [NNW, NW, NE, WNW, ENE]
  ]
].map(table => Int8Array.from(table.flat()))

/** Direction towards a cursor in the same cell: (above 1, right 2, below 4, left 8) - 1, times two, plus sense. */
export const CLOSE = [
  NNW, NNE, ENE, ESE, NE, NE, SSE, SSW, 0, 0, SE, SE, 0, 0, WSW, WNW, NW, NW, 0, 0, 0, 0, SW, SW, 0, 0, 0, 0, 0, 0
]

/** Army size setting (0-32) to the percentage of the map that fighters fill. */
export const FILL = [
  1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 25, 27, 29, 31, 33, 36, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 99
]
