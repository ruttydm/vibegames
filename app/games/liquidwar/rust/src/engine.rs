// SPDX-License-Identifier: GPL-2.0-or-later
// The Liquid War 5 rules (fighter.c, army.c, cursor.c). See LICENSE.md in the folder above.
use crate::mesh::Mesh;
use crate::tables::*;

pub const UP: i32 = 1;
pub const RIGHT: i32 = 2;
pub const DOWN: i32 = 4;
pub const LEFT: i32 = 8;
pub const MAX_TEAMS: usize = 32;
const FULL: i32 = 16384;

/// Liquid War 5's settings. Each runs from 0 to 32, and the cursor from 1 to 5 pixels a tick.
pub struct Rules {
    pub attack: i32,
    pub defense: i32,
    pub health: i32,
    pub influence: i32,
    pub army: i32,
    pub speed: i32,
}

/// battle.ts reads the first three fields straight from memory.
#[repr(C)]
pub struct Cursor {
    pub x: i32,
    pub y: i32,
    pub active: i32,
    pub keys: i32,
    /// A spot to walk to, at the same speed as the keys. No spot when x is 0, which is always wall.
    pub aim_x: i32,
    pub aim_y: i32,
    value: i32,
}
/// How many 32-bit numbers a cursor takes.
pub const CURSOR: usize = size_of::<Cursor>() / 4;

#[derive(Clone, Copy, Default)]
struct Strength {
    attack: i32,
    defense: i32,
    fresh: i32,
}

pub struct LiquidWar {
    w: i32,
    h: i32,
    floor: Vec<u8>,
    mesh: Mesh,
    /// The mesh cell of each pixel, or -1 for wall.
    cell: Vec<i32>,
    /// Fighter standing on each pixel, or -1.
    standing: Vec<i32>,
    pub teams: usize,
    pub rules: Rules,
    pub cursors: Vec<Cursor>,
    /// Fighters per team, as counted during the last tick.
    pub count: Vec<i32>,
    pub clock: i32,
    pub fx: Vec<i16>,
    pub fy: Vec<i16>,
    pub health: Vec<i16>,
    pub side: Vec<i8>,
}

impl LiquidWar {
    pub fn new(floor: Vec<u8>, w: usize, h: usize, teams: usize, rules: Rules) -> LiquidWar {
        let mesh = Mesh::new(&floor, w, h, teams);
        let mut cell = vec![-1; w * h];
        let mut room = 0;
        for n in 0..mesh.count {
            let size = mesh.size[n] as usize;
            room += mesh.size[n] * mesh.size[n];
            for row in 0..size {
                let from = (mesh.y[n] as usize + row) * w + mesh.x[n] as usize;
                cell[from..from + size].fill(n as i32);
            }
        }
        let each = ((room * FILL[rules.army as usize] / 100).max(1) / teams as i32).max(1);
        let army = each as usize * teams;
        let mut war = LiquidWar {
            w: w as i32,
            h: h as i32,
            floor,
            mesh,
            cell,
            standing: vec![-1; w * h],
            teams,
            rules,
            cursors: Vec::with_capacity(teams),
            count: vec![0; teams],
            clock: 2,
            fx: Vec::with_capacity(army),
            fy: Vec::with_capacity(army),
            health: Vec::with_capacity(army),
            side: Vec::with_capacity(army),
        };
        for team in 0..teams {
            war.muster(team, each);
        }
        war
    }

    pub fn army(&self) -> usize {
        self.side.len()
    }

    /// Line a team up in a square spiral around its corner of the map.
    fn muster(&mut self, team: usize, wanted: i32) {
        let (w, h) = (self.w, self.h);
        let (sx, sy) = match team {
            0 => self.near(w / 6, h / 4),
            1 => self.near(w / 2, h / 4),
            2 => self.near(5 * w / 6, h / 4),
            3 => self.near(w / 6, 3 * h / 4),
            4 => self.near(w / 2, 3 * h / 4),
            5 => self.near(5 * w / 6, 3 * h / 4),
            _ => self.farthest(),
        };
        let (mut left, mut right, mut top, mut bottom) = (sx, sx, sy, sy);
        let (mut placed, mut sum_x, mut sum_y) = (0, 0, 0);
        let mut full = false;
        let mut add = |x: i32, y: i32, full: &mut bool| {
            if *full || x < 1 || y < 1 || x >= w - 1 || y >= h - 1 {
                return;
            }
            let i = (y * w + x) as usize;
            if self.cell[i] < 0 || self.standing[i] >= 0 {
                return;
            }
            self.standing[i] = self.side.len() as i32;
            self.fx.push(x as i16);
            self.fy.push(y as i16);
            self.health.push((FULL - 1) as i16);
            self.side.push(team as i8);
            placed += 1;
            *full = placed == wanted;
            sum_x += x;
            sum_y += y;
        };
        while !full {
            for x in left..=right {
                add(x, top, &mut full);
            }
            if right < w - 2 {
                right += 1;
            }
            for y in top..=bottom {
                add(right, y, &mut full);
            }
            if bottom < h - 2 {
                bottom += 1;
            }
            for x in (left..=right).rev() {
                add(x, bottom, &mut full);
            }
            if left > 1 {
                left -= 1;
            }
            for y in (top..=bottom).rev() {
                add(left, y, &mut full);
            }
            if top > 1 {
                top -= 1;
            }
            if left <= 1 && right >= w - 2 && top <= 1 && bottom >= h - 2 {
                break;
            }
        }
        let (x, y) = if placed > 0 { self.near(sum_x / placed, sum_y / placed) } else { (sx, sy) };
        self.cursors.push(Cursor { x, y, active: (placed > 0) as i32, keys: 0, aim_x: 0, aim_y: 0, value: 1_000_000 });
    }

    fn open(&self, x: i32, y: i32) -> bool {
        x >= 0 && y >= 0 && x < self.w && y < self.h && self.floor[(y * self.w + x) as usize] != 0
    }

    /// The floor closest to a point.
    pub fn near(&self, x: i32, y: i32) -> (i32, i32) {
        if self.open(x, y) {
            return (x, y);
        }
        for r in 1..100 {
            for dx in -r..=r {
                for dy in [-r, r] {
                    if self.open(x + dx, y + dy) {
                        return (x + dx, y + dy);
                    }
                }
            }
            for dy in -r + 1..r {
                for dx in [-r, r] {
                    if self.open(x + dx, y + dy) {
                        return (x + dx, y + dy);
                    }
                }
            }
        }
        (x, y)
    }

    /// From the seventh on, teams start as far from everyone else as they can.
    fn farthest(&self) -> (i32, i32) {
        let (mut best, mut most) = ((self.w / 2, self.h / 2), 0);
        for y in (2..self.h - 2).step_by(4) {
            for x in (2..self.w - 2).step_by(4) {
                if !self.open(x, y) {
                    continue;
                }
                let far = self.cursors.iter().map(|c| (x - c.x).pow(2) + (y - c.y).pow(2)).min().unwrap_or(0);
                if far > most {
                    most = far;
                    best = (x, y);
                }
            }
        }
        best
    }

    pub fn tick(&mut self) {
        let (w, h, teams, clock, speed) = (self.w, self.h, self.teams, self.clock, self.rules.speed);
        let mesh = &mut self.mesh;
        for (t, c) in self.cursors.iter_mut().enumerate() {
            if c.active == 0 || (c.keys == 0 && c.aim_x == 0) {
                continue;
            }
            let (dx, dy) = if c.aim_x > 0 {
                ((c.aim_x - c.x).clamp(-speed, speed), (c.aim_y - c.y).clamp(-speed, speed))
            } else {
                let held = |key: i32| if c.keys & key != 0 { speed } else { 0 };
                (held(RIGHT) - held(LEFT), held(DOWN) - held(UP))
            };
            let (x, y) = ((c.x + dx).clamp(1, w - 2), (c.y + dy).clamp(1, h - 2));
            let (from, to) = (self.cell[(c.y * w + c.x) as usize], self.cell[(y * w + x) as usize]);
            if from >= 0 {
                mesh.seen[from as usize * teams + t] = -1;
            }
            if x != c.x || y != c.y || clock % 13 == 0 {
                c.value -= 1;
            }
            c.x = x;
            c.y = y;
            if to >= 0 {
                let m = to as usize * teams + t;
                mesh.spot[m] = (x as i16, y as i16);
                mesh.seen[m] = 1;
            }
        }
        for (t, c) in self.cursors.iter().enumerate() {
            let n = self.cell[(c.y * w + c.x) as usize];
            if c.active != 0 && n >= 0 {
                mesh.grad[n as usize * teams + t] = c.value;
            }
        }
        mesh.spread(clock);
        self.march();
        for (c, &left) in self.cursors.iter_mut().zip(&self.count) {
            if left == 0 {
                c.active = 0;
            }
        }
        self.clock += 1;
    }

    /// Hurt the enemy on a pixel, if there is one. An enemy that runs out of health changes sides.
    fn hit(&mut self, at: usize, team: i8, damage: i32, fresh: i32) -> bool {
        let foe = self.standing[at];
        if foe < 0 || self.side[foe as usize] == team {
            return false;
        }
        let foe = foe as usize;
        let mut left = self.health[foe] as i32 - damage;
        if left < 0 {
            while left < 0 {
                left += fresh;
            }
            self.side[foe] = team;
        }
        self.health[foe] = left as i16;
        true
    }

    fn march(&mut self) {
        let (w, teams, clock) = (self.w, self.teams, self.clock);
        let mut strength = [Strength::default(); MAX_TEAMS];
        for (team, strength) in strength.iter_mut().enumerate().take(teams) {
            *strength = self.strength(team);
        }
        let tries = &TRIES[(clock / 3 % 2) as usize];
        let step: [i32; DIRS] = std::array::from_fn(|d| DIR_Y[d] * w + DIR_X[d]);
        let mut sense = false;
        let mut start = (clock / 6) as usize % DIRS;
        self.count.fill(0);

        for f in 0..self.army() {
            let side = self.side[f];
            let team = side as usize;
            let Strength { attack, defense, fresh } = strength[team];
            self.count[team] += 1;
            start = if start < DIRS - 1 { start + 1 } else { 0 };
            let (x, y) = (self.fx[f] as i32, self.fy[f] as i32);
            let here = y * w + x;
            let n = self.cell[here as usize] as usize;
            let m = n * teams + team;
            let seen = self.mesh.seen[m];
            if seen >= 0 {
                let (cx, cy) = (self.mesh.spot[m].0 as i32, self.mesh.spot[m].1 as i32);
                let way = (cy < y) as usize + (cx > x) as usize * 2 + (cy > y) as usize * 4 + (cx < x) as usize * 8;
                self.mesh.dir[m] = if way > 0 { CLOSE[(way - 1) * 2 + sense as usize] } else { start } as u8;
                sense = !sense;
            } else if -seen < clock {
                self.mesh.dir[m] = self.mesh.downhill(n, team, sense, start);
                self.mesh.seen[m] = -clock;
                sense = !sense;
            }

            let tries = &tries[self.mesh.dir[m] as usize];
            // The edge of the map is wall, so a fighter's neighbours are always on it.
            let at = |p: usize| (here + step[tries[p]]) as usize;
            if let Some(p) = (0..5).find(|&p| self.cell[at(p)] >= 0 && self.standing[at(p)] < 0) {
                self.standing[here as usize] = -1;
                self.standing[at(p)] = f as i32;
                self.fx[f] = (x + DIR_X[tries[p]]) as i16;
                self.fy[f] = (y + DIR_Y[tries[p]]) as i16;
                continue;
            }

            // Boxed in: fight what is ahead, then what is beside it, else patch up the friend in front.
            let beside = (attack >> 4).max(1);
            if self.hit(at(0), side, attack, fresh) || self.hit(at(1), side, beside, fresh) || self.hit(at(2), side, beside, fresh) {
                continue;
            }
            let friend = self.standing[at(0)];
            if friend >= 0 {
                let health = &mut self.health[friend as usize];
                *health = (*health as i32 + defense).min(FULL - 1) as i16;
            }
        }
    }

    /// How hard a team hits, mends and converts. With any influence but 8, the size of its army matters too.
    fn strength(&self, team: usize) -> Strength {
        let (rules, army) = (&self.rules, self.army() as i64);
        let bias = (rules.influence - 8) as i64;
        let mut share = ((self.count[team] as i64 * self.teams as i64 - army) * 256 / army).min(256);
        share = share * bias * bias / 64;
        if bias < 0 {
            share = -share;
        }
        if share < 0 {
            share /= 2;
        }
        share += 256;
        let scale = |setting: i32, by: i64| (share * root4(setting) / (256 * by)).clamp(1, FULL as i64 - 1) as i32;
        Strength { attack: scale(rules.attack, 8), defense: scale(rules.defense, 256), fresh: scale(rules.health, 4) }
    }

    /// A number that differs as soon as two battles differ.
    pub fn checksum(&self) -> u32 {
        let mut sum = self.clock as u32;
        for f in 0..self.army() {
            for v in [self.fx[f] as i32, self.fy[f] as i32, self.health[f] as i32, self.side[f] as i32] {
                sum = (sum ^ v as u32).wrapping_mul(16777619);
            }
        }
        sum
    }
}

/// The fourth root of a power of two, in the 16.16 numbers of the original.
fn root4(power: i32) -> i64 {
    let fixed = |v: i64| if v <= 0 { 0 } else { ((v as f64 / 65536.0).sqrt() * 65536.0) as i64 };
    fixed(fixed(1i32.wrapping_shl(power as u32) as i64))
}
