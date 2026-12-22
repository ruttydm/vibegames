// SPDX-License-Identifier: GPL-2.0-or-later
// Liquid War 5's mesh.c and grad.c. See LICENSE.md in the folder above.
use crate::tables::*;

const START: i32 = 2_000_000;
const LARGEST: usize = 16;

/// The floor, cut into square cells of 1 to 16 pixels that link to their neighbours in twelve directions.
/// Every cell keeps, per team, a distance to that team's cursor. All values are integers, so every
/// machine that runs the same inputs ends up with the same battle.
pub struct Mesh {
    pub count: usize,
    pub x: Vec<i32>,
    pub y: Vec<i32>,
    pub size: Vec<i32>,
    link: Vec<[i32; DIRS]>,
    pub grad: Vec<i32>,
    pub dir: Vec<u8>,
    /// Positive while the cursor is in the cell, else minus the tick its direction was last worked out.
    pub seen: Vec<i32>,
    /// Where in the cell the cursor is.
    pub spot: Vec<(i16, i16)>,
    teams: usize,
}

impl Mesh {
    pub fn new(floor: &[u8], w: usize, h: usize, teams: usize) -> Mesh {
        let total = w * h;
        let mut used: Vec<bool> = floor.iter().map(|&open| open != 0).collect();
        let mut size = vec![1usize; total];
        let mut link = vec![[-1i32; DIRS]; total];
        for y in 1..h - 1 {
            for x in 1..w - 1 {
                let i = y * w + x;
                if !used[i] {
                    continue;
                }
                for (d, to) in link[i].iter_mut().enumerate() {
                    let next = (i as i32 + DIR_Y[d] * w as i32 + DIR_X[d]) as usize;
                    if used[next] {
                        *to = next as i32;
                    }
                }
            }
        }
        let mut step = 1;
        while step <= LARGEST / 2 && merge(&mut used, &mut size, &mut link, w, h, step) {
            step *= 2;
        }

        let cells: Vec<usize> = (0..total).filter(|&i| used[i]).collect();
        let count = cells.len();
        let mut index = vec![-1i32; total];
        for (n, &i) in cells.iter().enumerate() {
            index[i] = n as i32;
        }
        Mesh {
            count,
            x: cells.iter().map(|&i| (i % w) as i32).collect(),
            y: cells.iter().map(|&i| (i / w) as i32).collect(),
            size: cells.iter().map(|&i| size[i] as i32).collect(),
            link: cells.iter().map(|&i| link[i].map(|to| if to < 0 { -1 } else { index[to as usize] })).collect(),
            grad: vec![START; count * teams],
            dir: (0..count * teams).map(|m| ((m / teams + m % teams) % DIRS) as u8).collect(),
            seen: vec![-1; count * teams],
            spot: vec![(0, 0); count * teams],
            teams,
        }
    }

    /// Pass distances on in one of the twelve directions. One direction per tick is what makes it feel liquid.
    pub fn spread(&mut self, clock: i32) {
        let d = (clock as usize * 7) % DIRS;
        for k in 0..self.count {
            let n = if FORWARD[d] { k } else { self.count - 1 - k };
            let to = self.link[n][d];
            if to < 0 {
                continue;
            }
            let (to, size, teams) = (to as usize, self.size[n], self.teams);
            // Two different cells, so their rows never overlap.
            let (from, target) = if n < to {
                let (low, high) = self.grad.split_at_mut(to * teams);
                (&low[n * teams..][..teams], &mut high[..teams])
            } else {
                let (low, high) = self.grad.split_at_mut(n * teams);
                (&high[..teams], &mut low[to * teams..][..teams])
            };
            for (target, from) in target.iter_mut().zip(from) {
                *target = (*target).min(from + size);
            }
        }
    }

    /// The neighbour nearest the cursor, scanning from `start` in one sense or the other.
    pub fn downhill(&self, n: usize, team: usize, up: bool, start: usize) -> u8 {
        let (mut best, mut dir, mut i) = (START, 0, start);
        loop {
            let to = self.link[n][i];
            if to >= 0 {
                let grad = self.grad[to as usize * self.teams + team];
                if grad < best {
                    best = grad;
                    dir = i;
                }
            }
            i = match (up, i) {
                (true, 11) => 0,
                (true, _) => i + 1,
                (false, 0) => DIRS - 1,
                (false, _) => i - 1,
            };
            if i == start {
                return dir as u8;
            }
        }
    }
}

/// Join blocks of four equal cells whose outer edges are uniform. False when nothing could be joined.
fn merge(used: &mut [bool], size: &mut [usize], link: &mut [[i32; DIRS]], w: usize, h: usize, step: usize) -> bool {
    let mut merged = false;
    for y in (0..h - step).step_by(step * 2) {
        for x in (0..w - step).step_by(step * 2) {
            let nw = y * w + x;
            let (ne, sw) = (nw + step, nw + step * w);
            let se = sw + step;
            if [nw, ne, sw, se].iter().any(|&i| !used[i] || size[i] != step) {
                continue;
            }
            let uniform = [
                (ne, NNW, NNE), (ne, ENE, ESE), (se, ENE, ESE), (se, SSE, SSW),
                (sw, SSE, SSW), (sw, WSW, WNW), (nw, WSW, WNW), (nw, NNW, NNE),
            ];
            if uniform.iter().any(|&(i, a, b)| link[i][a] != link[i][b]) {
                continue;
            }
            if [(ne, NE), (se, SE), (sw, SW), (nw, NW)].iter().any(|&(i, d)| link[i][d] < 0) {
                continue;
            }

            for gone in [ne, se, sw] {
                used[gone] = false;
            }
            size[nw] = step * 2;
            for (from, dirs) in [(ne, [NNE, NE, ENE]), (se, [ESE, SE, SSE]), (sw, [SSW, SW, WSW])] {
                for d in dirs {
                    link[nw][d] = link[from][d];
                }
            }
            for other in link[nw] {
                if other < 0 {
                    continue;
                }
                for to in &mut link[other as usize] {
                    if [ne, se, sw].iter().any(|&gone| *to == gone as i32) {
                        *to = nw as i32;
                    }
                }
            }
            merged = true;
        }
    }
    merged
}
