// SPDX-License-Identifier: GPL-2.0-or-later
// Tables from Liquid War 5 (fighter.c, army.c). See LICENSE.md in the folder above.

pub const DIRS: usize = 12;
pub const NNE: usize = 0;
pub const NE: usize = 1;
pub const ENE: usize = 2;
pub const ESE: usize = 3;
pub const SE: usize = 4;
pub const SSE: usize = 5;
pub const SSW: usize = 6;
pub const SW: usize = 7;
pub const WSW: usize = 8;
pub const WNW: usize = 9;
pub const NW: usize = 10;
pub const NNW: usize = 11;

pub const DIR_X: [i32; DIRS] = [0, 1, 1, 1, 1, 0, 0, -1, -1, -1, -1, 0];
pub const DIR_Y: [i32; DIRS] = [-1, -1, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1];

/// Directions that spread the gradient from the first cell to the last; the others run backwards.
pub const FORWARD: [bool; DIRS] = [false, false, true, true, true, true, true, true, false, false, false, false];

/// For each preferred direction, the five directions a fighter tries. The two tables alternate.
pub const TRIES: [[[usize; 5]; DIRS]; 2] = [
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
];

/// Direction towards a cursor in the same cell: (above 1, right 2, below 4, left 8) - 1, times two, plus sense.
pub const CLOSE: [usize; 30] = [
  NNW, NNE, ENE, ESE, NE, NE, SSE, SSW, 0, 0, SE, SE, 0, 0, WSW, WNW, NW, NW, 0, 0, 0, 0, SW, SW, 0, 0, 0, 0, 0, 0
];

/// Army size setting (0-32) to the percentage of the map that fighters fill.
pub const FILL: [i32; 33] = [
  1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 25, 27, 29, 31, 33, 36, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 99
];
