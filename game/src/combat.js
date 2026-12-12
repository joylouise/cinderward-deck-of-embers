// Combat engine: draw/play/discard, energy, block, status effects, enemy intents.
// Pure logic — every action returns animation events for the renderer to play.
import { ENEMIES, ENCOUNTERS } from './data.js';
import { cardDef } from './state.js';

export function startCombat(run, kind) {
  const floor = run.floor;
  const pool = kind === 'boss' ? ENCOUNTERS.boss
    : kind === 'elite' ? ENCOUNTERS.elite
    : floor <= 3 ? ENCOUNTERS.early : floor <= 9 ? ENCOUNTERS.mid : ENCOUNTERS.late;
  const ids = run.rng.pick(pool);
  const scale = 1 + Math.max(0, floor - 4) * 0.03; // the keep gets meaner as you climb
  const enemies = ids.map((id, i) => {
    const def = ENEMIES[id];
    const hp = Math.round(run.rng.int(def.hp[0], def.hp[1]) * (def.boss || def.elite ? 1 : scale));
    return { uid: i, id, def, name: def.name, hp, maxHp: hp, block: 0,
             str: 0, vuln: 0, weak: 0, poison: 0, intent: null, lastMove: null, turns: 0 };
  });
  const combat = {
    kind, enemies, turn: 0, energy: 3, maxEnergy: 3,
    drawPile: run.rng.shuffle(run.deck.map((c) => ({ ...c, bonus: 0 }))),
    hand: [], discardPile: [], exhaustPile: [],
    player: { block: 0, str: 0, dex: 0, vuln: 0, vulnFresh: 0, weak: 0, plated: 0,
              strPerTurn: 0, intangible: 0, dexLoss: 0 },
    drawNext: 0, firstAttackBonus: run.relics.includes('whetstone') ? 4 : 0,
    over: null, log: [],
  };
  if (run.relics.includes('warBanner')) combat.player.str += 1;
  if (run.relics.includes('stoneSkin')) combat.player.block += 8;
  if (run.relics.includes('bloodVial')) run.hp = Math.min(run.maxHp, run.hp + 2);
  for (const e of enemies) rollIntent(run, combat, e);
  return combat;
}

export function rollIntent(run, combat, enemy) {
  const moves = enemy.def.moves.filter(([kind, , p]) =>
    !(p && p.first && enemy.turns > 0));
  let move = run.rng.weighted(moves.map((m) => [m, m[1]]));
  const alternatives = moves.filter((m) => m[0] !== enemy.lastMove);
  if (move[0] === enemy.lastMove && alternatives.length && run.rng.chance(0.7)) {
    move = run.rng.weighted(alternatives.map((m) => [m, m[1]]));
  }
  enemy.lastMove = move[0];
  enemy.intent = { kind: move[0], ...move[2] };
  return enemy.intent;
}

export function intentDamage(combat, enemy) {
  const it = enemy.intent;
  if (!it || !it.dmg) return null;
  let dmg = it.dmg + enemy.str;
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (combat.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return { dmg: Math.max(0, dmg), hits: it.hits || 1 };
}

export function beginTurn(run, combat) {
  const events = [];
  combat.turn += 1; run.stats.turns += 1;
  const p = combat.player;
  // Block resets each turn — except turn 1, where startCombat relics
  // (Stone Skin's 8 Block) must survive into the first enemy phase.
  if (combat.turn > 1) p.block = 0;
  if (p.strPerTurn) { p.str += p.strPerTurn; events.push({ kind: 'buff', who: 'hero', text: `+${p.strPerTurn} Strength` }); }
  if (p.dexLoss) p.dex -= p.dexLoss;
  combat.energy = combat.maxEnergy + (combat.turn === 1 && run.relics.includes('lantern') ? 1 : 0);
  let draw = 5 + combat.drawNext;
  if (combat.turn === 1 && run.relics.includes('swiftBoots')) draw += 1;
  combat.drawNext = 0;
  drawCards(run, combat, draw, events);
  events.push({ kind: 'banner', text: combat.turn === 1 ? '⚔ FIGHT!' : `Turn ${combat.turn}` });
  return events;
}

export function drawCards(run, combat, n, events = []) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) break;
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) break;
      combat.drawPile = run.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      events.push({ kind: 'shuffle' });
    }
    combat.hand.push(combat.drawPile.pop());
  }
  return events;
}

function damageEnemy(run, combat, enemy, raw, events, pierce = false) {
  let dmg = raw;
  if (!pierce && enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let blocked = 0;
  if (!pierce && enemy.block > 0) {
    blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked; dmg -= blocked;
  }
  enemy.hp -= dmg;
  run.stats.damageDealt += dmg;
  events.push({ kind: 'damage', who: enemy.uid, amount: dmg, blocked });
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true; run.stats.kills += 1;
    events.push({ kind: 'death', who: enemy.uid, name: enemy.name });
  }
  return dmg;
}

export function damagePlayer(run, combat, raw, events) {
  let dmg = raw;
  if (combat.player.intangible > 0) dmg = Math.min(dmg, 1);
  let blocked = 0;
  if (combat.player.block > 0) {
    blocked = Math.min(combat.player.block, dmg);
    combat.player.block -= blocked; dmg -= blocked;
  }
  run.hp -= dmg;
  events.push({ kind: 'damage', who: 'hero', amount: dmg, blocked });
  if (dmg > 0 && run.relics.includes('thornCrown')) events.push({ kind: 'thorns' });
  checkPlayerDeath(run, combat, events);
  return dmg;
}

// Every lethal path (enemy hits, self-hurt cards) goes through the
// Phoenix Feather check before the run is declared lost.
export function checkPlayerDeath(run, combat, events) {
  if (run.hp > 0 || combat.over) return false;
  if (run.relics.includes('phoenix') && !run.phoenixUsed) {
    run.phoenixUsed = true;
    run.hp = Math.ceil(run.maxHp * 0.3);
    events.push({ kind: 'phoenix', hp: run.hp });
    return false;
  }
  run.hp = 0; combat.over = 'lose';
  events.push({ kind: 'playerDeath' });
  return true;
}

export function canPlay(combat, card) {
  return !combat.over && cardDef(card).cost <= combat.energy;
}

export function playCard(run, combat, handIndex, targetUid = null) {
  const card = combat.hand[handIndex];
  if (!card || !canPlay(combat, card)) return null;
  const def = cardDef(card);
  const events = [{ kind: 'play', card }];
  combat.energy -= def.cost;
  combat.hand.splice(handIndex, 1);
  run.stats.cardsPlayed += 1;
  const p = combat.player;
  const targets = def.target === 'all' ? combat.enemies.filter((e) => !e.dead)
    : def.target === 'enemy'
      ? [combat.enemies.find((e) => e.uid === targetUid && !e.dead) ||
         combat.enemies.find((e) => !e.dead)]
      : [];
  if (def.selfHurt) {
    run.hp -= def.selfHurt;
    events.push({ kind: 'damage', who: 'hero', amount: def.selfHurt, blocked: 0, self: true });
    if (checkPlayerDeath(run, combat, events)) {
      // Died paying the cost: the rest of the card never resolves.
      if (def.exhaust || def.type === 'power') combat.exhaustPile.push(card);
      else combat.discardPile.push(card);
      return events;
    }
  }
  if (def.dmg) {
    let base = def.dmg + (card.bonus || 0) + p.str;
    if (combat.firstAttackBonus) { base += combat.firstAttackBonus; combat.firstAttackBonus = 0; }
    if (p.weak > 0) base = Math.floor(base * 0.75);
    for (const enemy of targets) {
      if (!enemy) continue;
      for (let h = 0; h < (def.hits || 1); h++) {
        if (enemy.dead) break;
        damageEnemy(run, combat, enemy, Math.max(0, base), events);
      }
      if (def.healPerHit && !combat.over) {
        const healed = Math.min(run.maxHp - run.hp, def.healPerHit);
        run.hp += healed;
        if (healed) events.push({ kind: 'heal', who: 'hero', amount: healed });
      }
    }
    if (def.ramp) card.bonus = (card.bonus || 0) + def.ramp;
  }
  for (const enemy of targets) {
    if (!enemy || enemy.dead) continue;
    if (def.poison) { enemy.poison += def.poison; events.push({ kind: 'status', who: enemy.uid, text: `☠ ${def.poison} Poison` }); }
    if (def.vuln) { enemy.vuln += def.vuln; events.push({ kind: 'status', who: enemy.uid, text: `💥 ${def.vuln} Vulnerable` }); }
    if (def.weak) { enemy.weak += def.weak; events.push({ kind: 'status', who: enemy.uid, text: `🌀 ${def.weak} Weak` }); }
    if (def.doublePoison && enemy.poison) {
      enemy.poison *= 2;
      events.push({ kind: 'status', who: enemy.uid, text: `☠ Poison ${enemy.poison}!` });
    }
  }
  if (def.block) {
    const gained = Math.max(0, def.block + p.dex);
    p.block += gained;
    events.push({ kind: 'block', who: 'hero', amount: gained });
  }
  if (def.str) { p.str += def.str; events.push({ kind: 'buff', who: 'hero', text: `+${def.str} Strength` }); }
  if (def.dex) { p.dex += def.dex; events.push({ kind: 'buff', who: 'hero', text: `+${def.dex} Dexterity` }); }
  if (def.plated) { p.plated += def.plated; events.push({ kind: 'buff', who: 'hero', text: `Plated ${p.plated}` }); }
  if (def.strPerTurn) { p.strPerTurn += def.strPerTurn; events.push({ kind: 'buff', who: 'hero', text: 'Emberform!' }); }
  if (def.intangible) { p.intangible += def.intangible; p.dexLoss += def.dexLoss || 0;
    events.push({ kind: 'buff', who: 'hero', text: 'Intangible!' }); }
  if (def.doubleStr) { p.str *= 2; events.push({ kind: 'buff', who: 'hero', text: `Strength ${p.str}!` }); }
  if (def.energy) { combat.energy += def.energy; events.push({ kind: 'energy', amount: def.energy }); }
  if (def.draw) drawCards(run, combat, def.draw, events);
  if (def.drawNext) combat.drawNext += def.drawNext;
  if (def.exhaust || def.type === 'power') combat.exhaustPile.push(card);
  else combat.discardPile.push(card);
  checkWin(combat, events);
  return events;
}

export function usePotion(run, combat, potionId, targetUid = null) {
  const events = [{ kind: 'potion', potionId }];
  const p = combat.player;
  if (potionId === 'fire') {
    const enemy = combat.enemies.find((e) => e.uid === targetUid && !e.dead) ||
                  combat.enemies.find((e) => !e.dead);
    if (enemy) damageEnemy(run, combat, enemy, 20, events, true);
  } else if (potionId === 'block') { p.block += 12; events.push({ kind: 'block', who: 'hero', amount: 12 }); }
  else if (potionId === 'energy') { combat.energy += 2; events.push({ kind: 'energy', amount: 2 }); }
  else if (potionId === 'strength') { p.str += 2; events.push({ kind: 'buff', who: 'hero', text: '+2 Strength' }); }
  else if (potionId === 'swift') drawCards(run, combat, 3, events);
  else if (potionId === 'heal') {
    const healed = Math.min(run.maxHp - run.hp, 15);
    run.hp += healed; events.push({ kind: 'heal', who: 'hero', amount: healed });
  }
  checkWin(combat, events);
  return events;
}

function checkWin(combat, events) {
  if (!combat.over && combat.enemies.every((e) => e.dead)) {
    combat.over = 'win';
    events.push({ kind: 'victory' });
  }
}

export function endTurn(run, combat) {
  const events = [];
  const p = combat.player;
  // Player Weak decays at the end of the PLAYER phase: a stack an enemy
  // applied last round weakens this whole turn's attacks, then expires.
  // (Decaying it after the enemy phase would erase a fresh 1-stack
  // before it ever affected a single card.)
  p.weak = Math.max(0, p.weak - 1);
  if (p.plated) { p.block += p.plated; events.push({ kind: 'block', who: 'hero', amount: p.plated }); }
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  // poison ticks before enemies act
  for (const enemy of combat.enemies) {
    if (enemy.dead || !enemy.poison) continue;
    events.push({ kind: 'poisonTick', who: enemy.uid });
    damageEnemy(run, combat, enemy, enemy.poison, events, true);
    enemy.poison = Math.max(0, enemy.poison - 1);
  }
  checkWin(combat, events);
  if (combat.over) return events;
  for (const enemy of combat.enemies) {
    if (enemy.dead || combat.over) continue;
    enemy.turns += 1;
    enemy.block = 0;
    const it = enemy.intent;
    events.push({ kind: 'enemyAct', who: enemy.uid, intent: it.kind });
    if (it.dmg) {
      const { dmg, hits } = intentDamage(combat, enemy);
      for (let h = 0; h < hits; h++) {
        if (combat.over) break;
        const dealt = damagePlayer(run, combat, dmg, events);
        if (dealt > 0 && run.relics.includes('thornCrown') && !enemy.dead) {
          damageEnemy(run, combat, enemy, 3, events, true);
        }
      }
    }
    if (it.block) { enemy.block += it.block; events.push({ kind: 'block', who: enemy.uid, amount: it.block }); }
    if (it.str) { enemy.str += it.str; events.push({ kind: 'buff', who: enemy.uid, text: `+${it.str} Strength` }); }
    if (it.vuln) { p.vuln += it.vuln; p.vulnFresh += it.vuln;
      events.push({ kind: 'status', who: 'hero', text: `💥 ${it.vuln} Vulnerable` }); }
    if (it.weak) { p.weak += it.weak; events.push({ kind: 'status', who: 'hero', text: `🌀 ${it.weak} Weak` }); }
    checkWin(combat, events);
  }
  // Status decay at end of the round. Enemy Weak/Vulnerable applied
  // during the player phase have already done their work (weakened this
  // enemy phase / amplified this turn's attacks), so they tick down now.
  for (const enemy of combat.enemies) {
    enemy.vuln = Math.max(0, enemy.vuln - 1);
    enemy.weak = Math.max(0, enemy.weak - 1);
    if (!enemy.dead) rollIntent(run, combat, enemy);
  }
  // Player Vulnerable is the mirror image: stacks applied THIS enemy
  // phase (vulnFresh) must survive to amplify the NEXT enemy phase, so
  // only pre-existing stacks decay. Remaining duration is whichever
  // lasts longer: old stacks minus this round, or the fresh stacks.
  // Player Weak already decayed at the end of the player phase above,
  // so a fresh enemy-applied stack weakens the whole next turn.
  const oldVuln = p.vuln - p.vulnFresh;
  p.vuln = Math.max(Math.max(0, oldVuln - 1), p.vulnFresh);
  p.vulnFresh = 0;
  p.intangible = Math.max(0, p.intangible - 1);
  if (!combat.over) events.push(...beginTurn(run, combat));
  return events;
}

export function combatRewards(run, combat) {
  const kind = combat.kind;
  const gold = kind === 'boss' ? 0
    : kind === 'elite' ? run.rng.int(28, 42)
    : run.rng.int(12, 24) + run.floor;
  return {
    gold,
    potion: run.rng.chance(kind === 'elite' ? 0.65 : 0.38) ? true : false,
    relic: kind === 'elite' || kind === 'boss',
  };
}
