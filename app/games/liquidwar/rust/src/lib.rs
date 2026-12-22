// SPDX-License-Identifier: GPL-2.0-or-later
//! Everything a Liquid War battle computes. battle.ts is the only caller: it writes the floor, opens one
//! battle per WebAssembly instance and reads the armies straight from memory.
#![allow(clippy::missing_safety_doc)]
mod battle;
mod engine;
mod mesh;
mod tables;

use battle::Battle;
use engine::{CURSOR, LiquidWar, Rules};

/// Room for the floor: one byte per pixel, 1 where fighters can walk. The outer edge must be wall.
#[unsafe(no_mangle)]
pub extern "C" fn floor(pixels: usize) -> *mut u8 {
    Box::leak(vec![0u8; pixels].into_boxed_slice()).as_mut_ptr()
}

/// Takes the floor over.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn open(
    floor: *mut u8, w: usize, h: usize, teams: usize, people: usize, seed: u32,
    attack: i32, defense: i32, health: i32, influence: i32, army: i32, speed: i32,
) -> *mut Battle {
    let floor = unsafe { Vec::from_raw_parts(floor, w * h, w * h) };
    let war = LiquidWar::new(floor, w, h, teams, Rules { attack, defense, health, influence, army, speed });
    Box::into_raw(Box::new(Battle::new(war, people, seed)))
}

/// One tick. Returns the last team standing, or -1.
#[unsafe(no_mangle)]
pub extern "C" fn step(battle: &mut Battle) -> i32 {
    battle.step()
}

/// Keys to hold, or a spot to walk to when x is not 0.
#[unsafe(no_mangle)]
pub extern "C" fn lead(battle: &mut Battle, team: usize, keys: i32, x: i32, y: i32) {
    let cursor = &mut battle.war.cursors[team];
    (cursor.keys, cursor.aim_x, cursor.aim_y) = (keys, x, y);
}

#[unsafe(no_mangle)]
pub extern "C" fn hand(battle: &mut Battle, team: usize, computer: bool) {
    battle.hand(team, computer);
}

#[unsafe(no_mangle)]
pub extern "C" fn speed(battle: &mut Battle, speed: i32) {
    battle.war.rules.speed = speed;
}

/// The floor closest to a point, as y * 65536 + x.
#[unsafe(no_mangle)]
pub extern "C" fn near(battle: &Battle, x: i32, y: i32) -> i32 {
    let (x, y) = battle.war.near(x, y);
    y << 16 | x
}

#[unsafe(no_mangle)]
pub extern "C" fn army(battle: &Battle) -> usize {
    battle.war.army()
}

#[unsafe(no_mangle)]
pub extern "C" fn checksum(battle: &Battle) -> u32 {
    battle.war.checksum()
}

/// Where each list starts. They stay put for the whole battle.
#[unsafe(no_mangle)]
pub extern "C" fn fx(battle: &Battle) -> *const i16 {
    battle.war.fx.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn fy(battle: &Battle) -> *const i16 {
    battle.war.fy.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn health(battle: &Battle) -> *const i16 {
    battle.war.health.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn sides(battle: &Battle) -> *const i8 {
    battle.war.side.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn count(battle: &Battle) -> *const i32 {
    battle.war.count.as_ptr()
}
/// `cursor_size` numbers each: x, y and whether it still plays come first.
#[unsafe(no_mangle)]
pub extern "C" fn cursors(battle: &Battle) -> *const i32 {
    battle.war.cursors.as_ptr().cast()
}
#[unsafe(no_mangle)]
pub extern "C" fn cursor_size() -> usize {
    CURSOR
}
