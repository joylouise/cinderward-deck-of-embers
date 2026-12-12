// Run state and the branching map of the Cinder Keep: 15 floors, boss at the top.
import { STARTER_DECK, CARDS, RELICS, POTIONS } from './data.js';

export const FLOORS = 15; // rows 0..14, row 14 is the boss

export function newRun(rng, seed) {
  return {
    seed, rng,
    hp: 84, maxHp: 84, gold: 99,
    deck: STARTER_DECK.map((id) => ({ id, up: false })),
    relics: [], potions: ['fire', null, null],
    map: generateMap(rng),
    floor: -1, nodeId: null, visited: [],
    stats: { kills: 0, elites: 0, goldEarned: 0, cardsPlayed: 0, turns: 0, damageDealt: 0 },
    phoenixUsed: false, over: null,
  };
}

// Rows of 2-4 nodes with edges to the row above; every node reachable, paths cross.
export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < FLOORS; r++) {
    const count = r === FLOORS - 1 ? 1 : r === 0 ? 3 : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      row.push({ id: `${r}-${i}`, row: r, col: i, cols: count,
                 type: nodeType(rng, r), next: [], x: 0, y: 0 });
    }
    rows.push(row);
  }
  for (let r = 0; r < FLOORS - 1; r++) {
    const cur = rows[r]; const nxt = rows[r + 1];
    for (const node of cur) {
      const targets = new Set();
      const near = Math.round((node.col / Math.max(1, cur.length - 1)) * (nxt.length - 1));
      targets.add(near);
      if (rng.chance(0.55)) targets.add(Math.max(0, near - 1));
      if (rng.chance(0.55)) targets.add(Math.min(nxt.length - 1, near + 1));
      node.next = [...targets].sort((a, b) => a - b).map((i) => nxt[i].id);
    }
    // guarantee every node above has an incoming edge
    for (const up of nxt) {
      if (!cur.some((n) => n.next.includes(up.id))) {
        const from = cur[Math.min(cur.length - 1,
          Math.round((up.col / Math.max(1, nxt.length - 1)) * (cur.length - 1)))];
        from.next.push(up.id);
      }
    }
  }
  // Layout coordinates in a 980x560 box, boss at top. The boss row sits
  // at y=64 (not the very edge) so its "THE CINDER KING" label above the
  // node stays inside the viewBox; the bottom row ends at y=540.
  for (const row of rows) for (const node of row) {
    node.x = row.length === 1 ? 490
      : 130 + (node.col / (row.length - 1)) * 720 + ((node.row * 37 + node.col * 53) % 41) - 20;
    node.y = 540 - node.row * (476 / (FLOORS - 1));
  }
  return rows;
}

function nodeType(rng, row) {
  if (row === FLOORS - 1) return 'boss';
  if (row === FLOORS - 2) return 'rest'; // breather before the king
  if (row === 0) return 'battle';
  if (row === 7) return rng.pick(['treasure', 'rest', 'event']);
  return rng.weighted([['battle', 46], ['event', 16], ['elite', 13],
                       ['rest', 12], ['shop', 8], ['treasure', 5]]);
}

export function nodeById(run, id) {
  for (const row of run.map) for (const n of row) if (n.id === id) return n;
  return null;
}
export function availableNodes(run) {
  if (run.floor < 0) return run.map[0];
  const cur = nodeById(run, run.nodeId);
  return cur ? cur.next.map((id) => nodeById(run, id)).filter(Boolean) : [];
}

export function cardDef(card) {
  const base = CARDS[card.id];
  return card.up && base.plus ? { ...base, ...base.plus, upgraded: true } : base;
}
export function cardText(card) {
  const def = cardDef(card);
  let text = def.text.replace(/\{(\w+)\}/g, (_, k) => def[k] ?? '');
  // Upgrades that remove Exhaust (Limit Break+, Catalyst+) must not
  // keep advertising it.
  if (!def.exhaust) text = text.replace(/\s*<b>Exhaust<\/b>\./g, '');
  return text;
}
export function rewardChoices(rng, run, elite = false) {
  const pool = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');
  const byRarity = (r) => pool.filter((id) => CARDS[id].rarity === r);
  const choices = [];
  for (let i = 0; i < 3; i++) {
    const rarity = rng.weighted(elite
      ? [['common', 34], ['uncommon', 44], ['rare', 22]]
      : [['common', 55], ['uncommon', 33], ['rare', 12]]);
    let id = rng.pick(byRarity(rarity));
    let guard = 0;
    while (choices.includes(id) && guard++ < 12) id = rng.pick(byRarity(rarity));
    choices.push(id);
  }
  return choices;
}
export function randomRelic(rng, run) {
  const left = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  return left.length ? rng.pick(left) : null;
}
export function randomPotion(rng) { return rng.pick(Object.keys(POTIONS)); }
export function gainGold(run, amount) {
  const total = Math.round(amount * (run.relics.includes('luckyCoin') ? 1.25 : 1));
  run.gold += total; run.stats.goldEarned += total;
  return total;
}
export function heal(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}
