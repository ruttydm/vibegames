// SPDX-License-Identifier: GPL-2.0-or-later
use crate::engine::{DOWN, LEFT, LiquidWar, RIGHT, UP};

#[derive(Clone, Copy, Default)]
struct Plan {
    x: i32,
    y: i32,
    go: i32,
    rest: i32,
}

/// One round: the engine and its computer players. The same orders and keys always give the same round.
/// Nothing in `step` allocates, so the memory that battle.ts looks at never moves.
pub struct Battle {
    pub war: LiquidWar,
    seed: u64,
    /// Teams the computer plays: all after the first `people`, and those whose player is away.
    computer: Vec<bool>,
    plans: Vec<Plan>,
    /// The last team standing, or -1.
    won: i32,
}

impl Battle {
    pub fn new(war: LiquidWar, people: usize, seed: u32) -> Battle {
        Battle {
            seed: seed.max(1) as u64,
            computer: (0..war.teams).map(|team| team >= people).collect(),
            plans: vec![Plan::default(); war.teams],
            won: -1,
            war,
        }
    }

    fn random(&mut self, below: usize) -> usize {
        self.seed ^= self.seed << 13;
        self.seed ^= self.seed >> 7;
        self.seed ^= self.seed << 17;
        (self.seed % below as u64) as usize
    }

    /// The computer takes over from a player who left, or gives the army back.
    pub fn hand(&mut self, team: usize, computer: bool) {
        let cursor = &mut self.war.cursors[team];
        (cursor.keys, cursor.aim_x, cursor.aim_y) = (0, 0, 0);
        self.computer[team] = computer;
    }

    pub fn step(&mut self) -> i32 {
        if self.won >= 0 {
            return self.won;
        }
        for team in 0..self.war.teams {
            if self.computer[team] {
                self.war.cursors[team].keys = self.think(team);
            }
        }
        self.war.tick();
        let side = &self.war.side;
        if self.war.clock > 100 && side.iter().all(|&team| team == side[0]) {
            self.won = side[0] as i32;
        }
        self.won
    }

    /// Go for one of the nearest enemies in a random handful, then hold still while the army piles in.
    fn think(&mut self, team: usize) -> i32 {
        let (x, y) = (self.war.cursors[team].x, self.war.cursors[team].y);
        let towards = |plan: Plan| {
            let key = |held: bool, key: i32| if held { key } else { 0 };
            key(y > plan.y, UP) | key(y < plan.y, DOWN) | key(x < plan.x, RIGHT) | key(x > plan.x, LEFT)
        };
        let mut plan = self.plans[team];
        if plan.rest > 0 {
            self.plans[team].rest -= 1;
            return 0;
        }
        if plan.go > 0 {
            let there = (x - plan.x).abs() <= 2 && (y - plan.y).abs() <= 2;
            plan.go = if there { 0 } else { plan.go - 1 };
            if plan.go == 0 {
                plan.rest = 40 + self.random(80) as i32;
            }
            self.plans[team] = plan;
            return if there { 0 } else { towards(plan) };
        }
        let mut seen = [(0, 0, 0); 20];
        let mut found = 0;
        for _ in 0..10_000 {
            let f = self.random(self.war.army());
            if self.war.health[f] <= 0 || self.war.side[f] as usize == team {
                continue;
            }
            let (fx, fy) = (self.war.fx[f] as i32, self.war.fy[f] as i32);
            seen[found] = ((fx - x).abs() + (fy - y).abs(), fx, fy);
            found += 1;
            if found == seen.len() {
                break;
            }
        }
        if found == 0 {
            return 0;
        }
        seen[..found].sort_by_key(|&(far, ..)| far);
        let (_, px, py) = seen[self.random(found.min(5))];
        plan = Plan { x: px, y: py, go: (px - x).abs().max((py - y).abs()).min(100) + 5, rest: 0 };
        self.plans[team] = plan;
        towards(plan)
    }
}
