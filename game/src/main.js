// Cinderward — Deck of Embers. Screen flow and input: title, map, combat,
// rewards, rest sites, shop, events, and the run's end. Keyboard + mouse.
import { CARDS, RELICS, POTIONS, EVENTS } from './data.js';
import { makeRng, seedFromString } from './rng.js';
import { newRun, availableNodes, nodeById, cardDef, rewardChoices,
         randomRelic, randomPotion, gainGold, heal } from './state.js';
import { startCombat, beginTurn, playCard, endTurn, usePotion, canPlay,
         combatRewards } from './combat.js';
import { cardHTML, fighterHTML, intentHTML, statusChips, mapSVG, topStatsHTML,
         NODE_LABELS, potionTitle, esc } from './render.js';
import { creatureArt } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const screen = document.getElementById('screen');
const overlay = document.getElementById('overlay');
const backdrop = document.getElementById('backdrop');
const params = new URLSearchParams(location.search);

let run = null;
let combat = null;
let view = 'title';       // title | map | combat | reward | rest | shop | event | end
let selected = null;      // hand index awaiting a target
let potionArmed = null;   // potion slot awaiting a target
let busy = false;
let pendingReward = null;

const BACKDROPS = {
  title: 'linear-gradient(#2b1408, #170c06 55%, #0d0603)',
  map: 'linear-gradient(#1c1420, #241610 60%, #120a06)',
  combat: 'linear-gradient(#33160c, #241009 52%, #150905)',
  boss: 'linear-gradient(#3d0a0a, #2a0d08 52%, #160505)',
  rest: 'linear-gradient(#12241c, #1a2013 60%, #0d1006)',
  shop: 'linear-gradient(#2a1e0c, #241610 60%, #120a06)',
};
function setBackdrop(name) {
  backdrop.style.background = BACKDROPS[name] || BACKDROPS.combat;
  backdrop.querySelectorAll('.embers').forEach((e) => e.remove());
  const embers = document.createElement('div');
  embers.className = 'embers';
  let html = '';
  for (let i = 0; i < 26; i++) {
    const size = 3 + (i * 7) % 6;
    html += `<i style="left:${(i * 173) % 1260}px;width:${size}px;height:${size}px;
      animation-duration:${5 + (i * 13) % 7}s;animation-delay:${(i * 29) % 8}s"></i>`;
  }
  embers.innerHTML = html;
  backdrop.appendChild(embers);
}
function fitStage() {
  const stage = document.getElementById('stage');
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage); fitStage();

function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  setTimeout(() => el.classList.add('hidden'), 2400);
}
function refreshTop() {
  document.getElementById('runstats').innerHTML = run ? topStatsHTML(run) : '';
  document.getElementById('deck-count').textContent = run ? run.deck.length : 10;
}

/* ---------------- title ---------------- */
function showTitle() {
  view = 'title'; combat = null; setBackdrop('title'); refreshTop();
  screen.innerHTML = `<div class="center-col">
    <div style="width:190px">${creatureArt('hero', 18)}</div>
    <h1 class="title">CINDERWARD</h1>
    <div class="subtitle">Deck of Embers — climb the burning keep, build your deck,
      and dethrone the Cinder King on floor 15.</div>
    <button class="btn big" id="btn-start">🔥 Begin the Climb</button>
    <div class="seed-line">Seed <input id="seed-input" placeholder="random">
      · click cards or press 1–9, 0 · <b>E</b> end turn · <b>D</b> deck · <b>H</b> help</div>
  </div>`;
  document.getElementById('btn-start').onclick = () => {
    const raw = document.getElementById('seed-input').value.trim() || params.get('seed');
    startRun(raw ? seedFromString(raw) : (Math.random() * 2 ** 31) >>> 0);
  };
}
function startRun(seed) {
  run = newRun(makeRng(seed), seed);
  sfx.buff();
  showMap('Choose your first path up the keep.');
}

/* ---------------- map ---------------- */
function showMap(subtitle = 'Choose the next room.') {
  view = 'map'; combat = null; selected = null; setBackdrop('map'); refreshTop();
  const avail = availableNodes(run);
  screen.innerHTML = `<div id="map-wrap">
    <div id="map-title">🏰 THE CINDER KEEP</div>
    <div id="map-sub">${esc(subtitle)}</div>
    ${mapSVG(run, avail.map((n) => n.id))}
    <div class="map-legend"><span>⚔️ Battle</span><span>💀 Elite (relic!)</span>
      <span>🏕️ Rest</span><span>🛒 Shop</span><span>❓ Mystery</span>
      <span>🎁 Treasure</span><span>👑 Boss</span></div>
  </div>`;
  screen.querySelectorAll('.map-node.avail').forEach((el) => {
    el.onclick = () => enterNode(el.dataset.node);
  });
}
function enterNode(id) {
  const node = nodeById(run, id);
  run.floor = node.row; run.nodeId = id; run.visited.push(id);
  sfx.click(); refreshTop();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    beginCombat(node.type);
  } else if (node.type === 'rest') showRest();
  else if (node.type === 'shop') showShop();
  else if (node.type === 'event') showEvent();
  else if (node.type === 'treasure') showTreasure();
}

/* ---------------- combat ---------------- */
function beginCombat(kind) {
  view = 'combat'; selected = null; potionArmed = null;
  setBackdrop(kind === 'boss' ? 'boss' : 'combat');
  combat = startCombat(run, kind);
  const events = beginTurn(run, combat);
  renderCombat();
  playEvents(events);
}
function enemyLeft(i, total) {
  const spread = total === 1 ? [880] : total === 2 ? [760, 1010] : [660, 880, 1100];
  return spread[i] - 105;
}
function renderCombat() {
  refreshTop();
  const alive = combat.enemies.filter((e) => !e.dead);
  const targeting = selected !== null || potionArmed !== null;
  const hero = fighterHTML({ id: 'hero', name: 'The Cinderward', art: 'hero', hue: 18,
    hp: run.hp, maxHp: run.maxHp, block: combat.player.block, left: 150,
    chips: statusChips(combat.player, true) });
  const foes = combat.enemies.map((e, i) => fighterHTML({
    id: e.uid, name: e.name, art: e.def.art, hue: e.def.hue,
    hp: e.hp, maxHp: e.maxHp, block: e.block, scale: e.def.scale,
    left: enemyLeft(i, combat.enemies.length),
    intent: e.dead ? '' : intentHTML(combat, e), chips: statusChips(e),
    targetable: targeting && !e.dead, dead: e.dead })).join('');
  const n = combat.hand.length;
  const hand = combat.hand.map((card, i) => cardHTML(card, {
    index: i, z: i + 1, hotkey: (i + 1) % 10, // tenth card answers to 0
    rotation: n > 1 ? (i - (n - 1) / 2) * Math.min(3.2, 17 / n) : 0,
    unplayable: !canPlay(combat, card), selected: selected === i,
  })).join('');
  // Big hands shrink to fit between the piles instead of spilling off-stage.
  const handScale = Math.min(1, 790 / Math.max(1, n * 138));
  const potions = run.potions.map((p, i) =>
    `<div class="potion ${p ? '' : 'empty'}" data-potion="${i}" title="${esc(potionTitle(p))}">${p ? POTIONS[p].icon : '·'}</div>`).join('');
  screen.innerHTML = `
    <div id="arena"><div id="floor-line"></div>
      ${hero}
      ${foes}
    </div>
    <div id="handbar">
      <div id="potions">${potions}</div>
      <div id="energy-orb" title="Energy"><div class="num">${combat.energy}<span style="font-size:22px">/${combat.maxEnergy}</span></div><div class="lbl">ENERGY</div></div>
      <div class="pile" id="draw-pile"><div class="stack">🂠<div class="count">${combat.drawPile.length}</div></div>Draw</div>
      <div id="hand" style="transform: scale(${handScale})">${hand || '<div style="color:var(--dim);font-style:italic;padding-bottom:90px">Hand empty — end your turn.</div>'}</div>
      <div class="pile" id="discard-pile"><div class="stack">♻<div class="count">${combat.discardPile.length}</div></div>Discard</div>
      <div class="pile" id="exhaust-pile"><div class="stack">🔥<div class="count">${combat.exhaustPile.length}</div></div>Exhaust</div>
      <button class="btn big" id="end-turn" ${busy || combat.over ? 'disabled' : ''}>End Turn ⏭</button>
    </div>`;
  screen.querySelectorAll('[data-hand]').forEach((el) => {
    el.onclick = () => clickCard(Number(el.dataset.hand));
  });
  screen.querySelectorAll('[data-enemy]').forEach((el) => {
    el.onclick = () => clickEnemy(Number(el.dataset.enemy));
  });
  screen.querySelectorAll('[data-potion]').forEach((el) => {
    el.onclick = () => clickPotion(Number(el.dataset.potion));
  });
  const endBtn = document.getElementById('end-turn');
  if (endBtn) endBtn.onclick = doEndTurn;
}
function clickCard(i) {
  if (busy || !combat || combat.over) return;
  const card = combat.hand[i];
  if (!card) return;
  if (!canPlay(combat, card)) { toast('Not enough energy!'); return; }
  const def = cardDef(card);
  const alive = combat.enemies.filter((e) => !e.dead);
  if (def.target === 'enemy' && alive.length > 1 && selected !== i) {
    selected = i; potionArmed = null; sfx.card(); renderCombat();
    toast(`Choose a target for ${def.name}`);
    return;
  }
  selected = null;
  resolveEvents(playCard(run, combat, i, alive[0]?.uid));
}
function clickEnemy(uid) {
  if (busy || !combat || combat.over) return;
  if (potionArmed !== null) {
    const slot = potionArmed; potionArmed = null;
    const id = run.potions[slot]; run.potions[slot] = null;
    resolveEvents(usePotion(run, combat, id, uid));
  } else if (selected !== null) {
    const i = selected; selected = null;
    resolveEvents(playCard(run, combat, i, uid));
  }
}
function clickPotion(slot) {
  if (busy || !combat || combat.over) return;
  const id = run.potions[slot];
  if (!id) return;
  const alive = combat.enemies.filter((e) => !e.dead);
  if (POTIONS[id].target === 'enemy' && alive.length > 1) {
    potionArmed = slot; selected = null; renderCombat();
    toast(`Choose a target for ${POTIONS[id].name}`);
    return;
  }
  run.potions[slot] = null;
  resolveEvents(usePotion(run, combat, id, alive[0]?.uid));
}
function doEndTurn() {
  if (busy || !combat || combat.over) return;
  selected = null; potionArmed = null;
  resolveEvents(endTurn(run, combat));
}
async function resolveEvents(events) {
  if (!events) return;
  busy = true; renderCombat();
  await playEvents(events);
  busy = false;
  if (combat && combat.over === 'win') return afterVictory();
  if (combat && combat.over === 'lose') return showEnd(false);
  renderCombat();
}
function floater(who, text, cls) {
  const el = document.getElementById(`fighter-${who}`);
  if (!el) return;
  const f = document.createElement('div');
  f.className = `floater ${cls}`; f.textContent = text;
  const arena = document.getElementById('arena');
  const r = el.getBoundingClientRect(); const a = arena.getBoundingClientRect();
  const scale = a.width / 1280;
  f.style.left = `${(r.left - a.left) / scale + 70 + Math.random() * 40}px`;
  f.style.top = `${(r.top - a.top) / scale + 30}px`;
  arena.appendChild(f);
  setTimeout(() => f.remove(), 1100);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function playEvents(events) {
  for (const ev of events) {
    if (ev.kind === 'banner') {
      const b = document.createElement('div');
      b.id = 'turn-banner'; b.textContent = ev.text;
      screen.appendChild(b); setTimeout(() => b.remove(), 1150);
      await sleep(320);
    } else if (ev.kind === 'damage') {
      const el = document.getElementById(`fighter-${ev.who}`);
      if (el && ev.amount > 0) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
      if (ev.amount > 0) { floater(ev.who, `-${ev.amount}`, 'dmg'); ev.amount >= 15 ? sfx.bigHit() : sfx.hit(); }
      else if (ev.blocked) { floater(ev.who, 'Blocked!', 'blocked'); sfx.block(); }
      if (ev.who === 'hero' && ev.amount > 0 && !ev.self) sfx.hurt();
      await sleep(300);
      renderCombatSoft();
    } else if (ev.kind === 'block') {
      floater(ev.who, `🛡 +${ev.amount}`, 'blocked'); sfx.block(); await sleep(220); renderCombatSoft();
    } else if (ev.kind === 'heal') {
      floater(ev.who, `+${ev.amount} ❤`, 'heal'); sfx.heal(); await sleep(260); renderCombatSoft();
    } else if (ev.kind === 'buff' || ev.kind === 'status') {
      floater(ev.who, ev.text, 'buff'); sfx.buff(); await sleep(260); renderCombatSoft();
    } else if (ev.kind === 'enemyAct') {
      const el = document.getElementById(`fighter-${ev.who}`);
      if (el) { el.classList.add('enemy-lunge'); setTimeout(() => el.classList.remove('enemy-lunge'), 260); }
      await sleep(240);
    } else if (ev.kind === 'death') {
      sfx.death(); toast(`💀 ${ev.name} defeated!`); await sleep(420); renderCombatSoft();
    } else if (ev.kind === 'phoenix') {
      toast('🪶 The Phoenix Feather revives you!'); sfx.heal(); await sleep(600); renderCombatSoft();
    } else if (ev.kind === 'play') { sfx.card(); }
    else if (ev.kind === 'energy') { floater('hero', `⚡ +${ev.amount}`, 'buff'); }
    else if (ev.kind === 'poisonTick') { sfx.poison(); }
  }
}
function renderCombatSoft() { if (view === 'combat' && combat) renderCombat(); }

function afterVictory() {
  const kind = combat.kind;
  if (kind === 'elite') run.stats.elites += 1;
  if (run.relics.includes('emberHeart')) heal(run, 6);
  if (kind === 'boss') return showEnd(true);
  const rewards = combatRewards(run, combat);
  const gold = rewards.gold ? gainGold(run, rewards.gold) : 0;
  let potion = null;
  if (rewards.potion) {
    const slot = run.potions.indexOf(null);
    if (slot >= 0) { potion = randomPotion(run.rng); run.potions[slot] = potion; }
  }
  const relic = rewards.relic ? randomRelic(run.rng, run) : null;
  if (relic) run.relics.push(relic);
  pendingReward = { gold, potion, relic, choices: rewardChoices(run.rng, run, kind === 'elite') };
  sfx.gold();
  showReward(kind);
}

/* ---------------- reward / rest / shop / event / treasure ---------------- */
function showReward(kind) {
  view = 'reward'; setBackdrop('combat'); refreshTop();
  const r = pendingReward;
  screen.innerHTML = `<div class="center-col">
    <h2 style="font-size:42px;letter-spacing:3px;color:var(--ember2)">
      ${kind === 'elite' ? '💀 ELITE SLAIN!' : '⚔ VICTORY!'}</h2>
    <div class="loot-line">
      ${r.gold ? `<span>🪙 +${r.gold} gold</span>` : ''}
      ${r.potion ? `<span>${POTIONS[r.potion].icon} ${POTIONS[r.potion].name}</span>` : ''}
      ${r.relic ? `<span title="${esc(RELICS[r.relic].text)}">${RELICS[r.relic].icon} <b>${RELICS[r.relic].name}</b> — ${esc(RELICS[r.relic].text)}</span>` : ''}
    </div>
    <div class="subtitle">Choose a card for your deck:</div>
    <div class="choice-row">${r.choices.map((id, i) =>
      cardHTML({ id, up: false }, { static: true, pickable: true, data: `data-pick="${i}"` })).join('')}</div>
    <button class="btn" id="skip-reward">Skip card</button>
  </div>`;
  screen.querySelectorAll('[data-pick]').forEach((el) => {
    el.onclick = () => {
      const id = r.choices[Number(el.dataset.pick)];
      run.deck.push({ id, up: false });
      toast(`🂡 ${CARDS[id].name} added to your deck`);
      sfx.card(); showMap('The keep awaits. Choose the next room.');
    };
  });
  document.getElementById('skip-reward').onclick = () => showMap('Choose the next room.');
}
function showRest() {
  view = 'rest'; setBackdrop('rest'); refreshTop();
  const healAmt = Math.floor(run.maxHp * 0.3);
  screen.innerHTML = `<div class="center-col">
    <div class="event-art">🏕️</div>
    <h2 style="font-size:38px;color:var(--ember2);letter-spacing:2px">REST SITE</h2>
    <div class="event-text">A quiet alcove, a small fire. The keep's heat fades here — briefly.</div>
    <div class="choice-btns">
      <button class="btn" id="rest-heal">😴 Rest<small>Heal ${healAmt} HP (30% of max)</small></button>
      <button class="btn" id="rest-smith">🔨 Smith<small>Upgrade a card in your deck</small></button>
    </div></div>`;
  document.getElementById('rest-heal').onclick = () => {
    const healed = heal(run, healAmt); sfx.heal();
    toast(`❤ Healed ${healed} HP`); showMap('Rested. Choose the next room.');
  };
  document.getElementById('rest-smith').onclick = () => pickCardFromDeck('Upgrade which card?',
    (card) => !card.up, (card) => {
      card.up = true; toast(`🔨 ${CARDS[card.id].name}+ forged!`); sfx.buff();
      showMap('Upgraded. Choose the next room.');
    });
}
function showTreasure() {
  view = 'event'; setBackdrop('shop');
  const gold = gainGold(run, run.rng.int(35, 60));
  const relic = randomRelic(run.rng, run);
  if (relic) run.relics.push(relic);
  refreshTop(); sfx.gold();
  screen.innerHTML = `<div class="center-col">
    <div class="event-art">🎁</div>
    <h2 style="font-size:38px;color:var(--ember2);letter-spacing:2px">TREASURE!</h2>
    <div class="loot-line"><span>🪙 +${gold} gold</span>
      ${relic ? `<span>${RELICS[relic].icon} <b>${RELICS[relic].name}</b> — ${esc(RELICS[relic].text)}</span>` : ''}</div>
    <button class="btn big" id="treasure-ok">Take it all</button></div>`;
  document.getElementById('treasure-ok').onclick = () => showMap('Choose the next room.');
}
let shopStock = null;
function showShop() {
  view = 'shop'; setBackdrop('shop'); refreshTop();
  if (!shopStock) {
    const ids = rewardChoices(run.rng, run, true).concat(rewardChoices(run.rng, run));
    shopStock = {
      cards: [...new Set(ids)].slice(0, 5).map((id) => ({
        id, price: CARDS[id].rarity === 'rare' ? run.rng.int(140, 175)
          : CARDS[id].rarity === 'uncommon' ? run.rng.int(68, 92) : run.rng.int(42, 58),
        sold: false })),
      relic: (() => { const id = randomRelic(run.rng, run);
        return id ? { id, price: run.rng.int(140, 180), sold: false } : null; })(),
      potion: { id: randomPotion(run.rng), price: 48, sold: false },
      removePrice: 75, removed: false,
    };
  }
  const s = shopStock;
  screen.innerHTML = `<div class="center-col" style="justify-content:flex-start;padding-top:16px;gap:12px">
    <h2 style="font-size:36px;color:var(--ember2);letter-spacing:2px">🛒 THE ASH MERCHANT</h2>
    <div class="subtitle">"Fine wares, warden. Everything must burn — I mean, go."</div>
    <div class="shop-grid">
      ${s.cards.map((item, i) => `<div class="shop-item ${item.sold ? 'sold' : ''}">
        ${cardHTML({ id: item.id, up: false }, { static: true, pickable: !item.sold, data: `data-buy="${i}"` })}
        <div class="price ${run.gold < item.price ? 'cant' : ''}">${item.sold ? 'SOLD' : `🪙 ${item.price}`}</div></div>`).join('')}
    </div>
    <div class="choice-btns" style="flex-direction:row;min-width:0">
      ${s.relic ? `<button class="btn" id="buy-relic" ${s.relic.sold || run.gold < s.relic.price ? 'disabled' : ''}>
        ${RELICS[s.relic.id].icon} ${RELICS[s.relic.id].name} — 🪙 ${s.relic.price}
        <small>${esc(RELICS[s.relic.id].text)}</small></button>` : ''}
      <button class="btn" id="buy-potion" ${s.potion.sold || run.gold < s.potion.price ? 'disabled' : ''}>
        ${POTIONS[s.potion.id].icon} ${POTIONS[s.potion.id].name} — 🪙 ${s.potion.price}
        <small>${esc(POTIONS[s.potion.id].text)}</small></button>
      <button class="btn" id="buy-remove" ${s.removed || run.gold < s.removePrice ? 'disabled' : ''}>
        🗑️ Card Removal — 🪙 ${s.removePrice}<small>Remove a card from your deck</small></button>
      <button class="btn big" id="leave-shop">Leave ➜</button>
    </div></div>`;
  screen.querySelectorAll('[data-buy]').forEach((el) => {
    el.onclick = () => {
      const item = s.cards[Number(el.dataset.buy)];
      if (item.sold || run.gold < item.price) { toast('Not enough gold!'); return; }
      run.gold -= item.price; item.sold = true;
      run.deck.push({ id: item.id, up: false });
      sfx.gold(); toast(`🂡 ${CARDS[item.id].name} added`); showShop();
    };
  });
  const relicBtn = document.getElementById('buy-relic');
  if (relicBtn) relicBtn.onclick = () => {
    run.gold -= s.relic.price; s.relic.sold = true; run.relics.push(s.relic.id);
    sfx.gold(); toast(`${RELICS[s.relic.id].icon} ${RELICS[s.relic.id].name} acquired!`); showShop();
  };
  document.getElementById('buy-potion').onclick = () => {
    const slot = run.potions.indexOf(null);
    if (slot < 0) { toast('Potion belt full!'); return; }
    run.gold -= s.potion.price; s.potion.sold = true; run.potions[slot] = s.potion.id;
    sfx.gold(); showShop();
  };
  document.getElementById('buy-remove').onclick = () => {
    pickCardFromDeck('Remove which card?', () => true, (card, idx) => {
      run.gold -= s.removePrice; s.removed = true;
      run.deck.splice(idx, 1);
      toast(`🗑️ ${CARDS[card.id].name} removed`); showShop();
    }, () => showShop());
  };
  document.getElementById('leave-shop').onclick = () => {
    shopStock = null; showMap('Choose the next room.');
  };
}
function showEvent() {
  view = 'event'; setBackdrop('map'); refreshTop();
  const ev = run.rng.pick(EVENTS);
  screen.innerHTML = `<div class="center-col">
    <div class="event-art">${ev.art}</div>
    <h2 style="font-size:38px;color:var(--ember2);letter-spacing:2px">${esc(ev.title)}</h2>
    <div class="event-text">${esc(ev.text)}</div>
    <div class="choice-btns">${ev.choices.map((c, i) =>
      `<button class="btn" data-choice="${i}" ${c.needGold && run.gold < c.needGold ? 'disabled' : ''}>
        ${esc(c.label)}<small>${esc(c.sub)}</small></button>`).join('')}
    </div></div>`;
  screen.querySelectorAll('[data-choice]').forEach((el) => {
    el.onclick = () => resolveEvent(ev.choices[Number(el.dataset.choice)].effect);
  });
}
// Event HP loss honours the Phoenix Feather, same as combat damage.
// Returns 'alive', 'phoenix' (revived), or 'dead'.
function eventHurt(amount) {
  run.hp -= amount;
  if (run.hp > 0) return 'alive';
  if (run.relics.includes('phoenix') && !run.phoenixUsed) {
    run.phoenixUsed = true;
    run.hp = Math.ceil(run.maxHp * 0.3);
    return 'phoenix';
  }
  run.hp = 0;
  return 'dead';
}
function resolveEvent(effect) {
  const done = (msg) => { if (msg) toast(msg); showMap('Choose the next room.'); };
  if (effect === 'heal18') { sfx.heal(); return done(`❤ Healed ${heal(run, 18)} HP`); }
  if (effect === 'buyRelic') {
    run.gold -= 40; const relic = randomRelic(run.rng, run);
    if (relic) { run.relics.push(relic); return done(`${RELICS[relic].icon} ${RELICS[relic].name}!`); }
    return done('The flame gives nothing.');
  }
  if (effect === 'upgradeRandom') {
    const upgradable = run.deck.filter((c) => !c.up);
    if (upgradable.length) { const c = run.rng.pick(upgradable); c.up = true;
      return done(`🔨 ${CARDS[c.id].name}+ forged!`); }
    return done('Nothing left to reforge.');
  }
  if (effect === 'removeRandomGold' || effect === 'removeRandom') {
    const idx = run.rng.int(0, run.deck.length - 1);
    const [gone] = run.deck.splice(idx, 1);
    if (effect === 'removeRandomGold') gainGold(run, 30);
    return done(`🗑️ ${CARDS[gone.id].name} removed`);
  }
  if (effect === 'gamble') {
    run.gold -= 50;
    if (run.rng.chance(0.5)) { gainGold(run, 130); sfx.gold(); return done('🎲 You win 130 gold!'); }
    return done('🎲 The dice betray you. -50 gold');
  }
  if (effect === 'bloodRare') {
    const fate = eventHurt(8);
    const rares = Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'rare');
    const id = run.rng.pick(rares); run.deck.push({ id, up: false });
    if (fate === 'dead') return showEnd(false);
    return done(fate === 'phoenix'
      ? `🪶 Phoenix Feather revives you! ${CARDS[id].name} joins your deck`
      : `🩸 ${CARDS[id].name} joins your deck`);
  }
  if (effect === 'wellGold') {
    const fate = eventHurt(6); gainGold(run, 90); sfx.gold();
    if (fate === 'dead') return showEnd(false);
    return done(fate === 'phoenix'
      ? '🪶 Phoenix Feather revives you! +90 gold from the depths'
      : '🪙 +90 gold from the depths');
  }
  return done(null);
}

/* ---------------- overlays: deck / help / pick ---------------- */
function openOverlay(html) {
  overlay.innerHTML = `<div class="panel">${html}</div>`;
  overlay.classList.remove('hidden');
}
function closeOverlay() { overlay.classList.add('hidden'); overlay.innerHTML = ''; }
overlay.onclick = (e) => { if (e.target === overlay) closeOverlay(); };
function showDeck() {
  if (!run) { toast('Start a run first!'); return; }
  const sorted = run.deck.slice().sort((a, b) =>
    CARDS[a.id].cost - CARDS[b.id].cost || CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  openOverlay(`<h2>🂡 YOUR DECK (${run.deck.length} cards)</h2>
    <div class="deck-grid">${sorted.map((c) => cardHTML(c, { static: true })).join('')}</div>
    <div style="text-align:center;margin-top:12px"><button class="btn" onclick="document.getElementById('overlay').classList.add('hidden')">Close (Esc)</button></div>`);
}
function pickCardFromDeck(title, filter, onPick, onCancel = null) {
  const entries = run.deck.map((card, idx) => ({ card, idx })).filter(({ card }) => filter(card));
  if (!entries.length) { toast('No valid cards!'); if (onCancel) onCancel(); return; }
  openOverlay(`<h2>${esc(title)}</h2>
    <div class="deck-grid">${entries.map(({ card, idx }) =>
      cardHTML(card, { static: true, pickable: true, data: `data-idx="${idx}"` })).join('')}</div>
    <div style="text-align:center;margin-top:12px"><button class="btn" id="pick-cancel">Cancel</button></div>`);
  overlay.querySelectorAll('[data-idx]').forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.idx);
      closeOverlay(); onPick(run.deck[idx], idx);
    };
  });
  document.getElementById('pick-cancel').onclick = () => {
    closeOverlay(); if (onCancel) onCancel();
  };
}
function showHelp() {
  openOverlay(`<h2>🔥 HOW TO PLAY CINDERWARD</h2>
  <div class="help-cols">
    <div><h3>The climb</h3>
      Pick a path up the 15-floor keep. Win battles to draft new cards,
      beat 💀 elites for relics, rest, shop, and gamble — then face
      <b>The Cinder King</b> on floor 15. Die, and the run ends.</div>
    <div><h3>Combat</h3>
      Each turn: <b>3 Energy</b>, draw 5. Click a card (or press 1–9, 0 for the tenth);
      targeted cards then ask for an enemy. <b>E</b> ends the turn.
      Enemy <b>intents</b> above their heads show exactly what they will do —
      Block before big hits!</div>
    <div><h3>Statuses</h3>
      💥 <b>Vulnerable</b>: +50% damage taken · 🌀 <b>Weak</b>: -25% damage dealt<br>
      ☠ <b>Poison</b>: damage each turn, ignores Block<br>
      💪 <b>Strength</b> / 🦶 <b>Dexterity</b>: +damage / +Block per card<br>
      🛡 <b>Block</b> absorbs damage, resets each turn.</div>
  </div>
  <div style="text-align:center;margin-top:16px">
    <button class="btn big" onclick="document.getElementById('overlay').classList.add('hidden')">Back to the fire</button></div>`);
}

/* ---------------- run end ---------------- */
function showEnd(won) {
  view = 'end'; setBackdrop(won ? 'title' : 'boss'); refreshTop();
  won ? sfx.win() : sfx.lose();
  const s = run.stats;
  screen.innerHTML = `<div class="center-col">
    <div style="width:${won ? 200 : 160}px">${creatureArt(won ? 'king' : 'hero', won ? 18 : 220)}</div>
    <h1 class="title" style="font-size:58px">${won ? '👑 THE KING FALLS!' : '💀 THE EMBERS DIE'}</h1>
    <div class="subtitle">${won
      ? 'The Cinder Keep cools at last. You are the Warden of Embers.'
      : `The keep claims another warden on floor ${run.floor + 1}. The deck remembers.`}</div>
    <div class="end-stats">
      <div><b>${run.floor + 1}</b>Floor reached</div>
      <div><b>${s.kills}</b>Enemies slain</div>
      <div><b>${s.elites}</b>Elites beaten</div>
      <div><b>${run.deck.length}</b>Cards in deck</div>
      <div><b>${s.damageDealt}</b>Damage dealt</div>
      <div><b>${s.turns}</b>Turns taken</div>
    </div>
    <div class="seed-line">Run seed: ${run.seed}</div>
    <button class="btn big" id="btn-again">🔥 Climb Again</button>
  </div>`;
  document.getElementById('btn-again').onclick = () => showTitle();
}

/* ---------------- global input ---------------- */
document.getElementById('btn-deck').onclick = showDeck;
document.getElementById('btn-help').onclick = showHelp;
document.getElementById('btn-map').onclick = () => {
  if (run && (view === 'map')) return;
  if (run && view !== 'combat') toast('Finish this room first!');
  else if (combat) toast(`Floor ${run.floor + 1}: ${NODE_LABELS[nodeById(run, run.nodeId)?.type] || 'Battle'}`);
};
document.getElementById('btn-sound').onclick = (e) => {
  setMuted(!isMuted());
  e.currentTarget.textContent = isMuted() ? '🔇' : '🔊';
};
addEventListener('keydown', (e) => {
  // Typing a seed must not trigger D/H/M/E or card hotkeys.
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'
      || e.target.isContentEditable)) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if (e.key === 'Escape') {
    if (!overlay.classList.contains('hidden')) return closeOverlay();
    if (selected !== null || potionArmed !== null) {
      selected = null; potionArmed = null; renderCombatSoft();
    }
    return;
  }
  // While an overlay (deck/help/pick) is open, game keys stay inert.
  if (!overlay.classList.contains('hidden')) return;
  if (e.key === 'm' || e.key === 'M') return document.getElementById('btn-sound').click();
  if (e.key === 'h' || e.key === 'H') return showHelp();
  if (e.key === 'd' || e.key === 'D') return showDeck();
  if (view !== 'combat' || busy) return;
  if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); doEndTurn(); }
  const num = e.key === '0' ? 10 : Number(e.key);
  if (num >= 1 && num <= 10 && combat.hand[num - 1]) clickCard(num - 1);
});

/* Screenshot staging (?shot=combat|map|reward|boss): builds a real mid-run
   state through the same code paths a player reaches, then renders it. */
function stageShot(name) {
  startRun(20261212);
  run.hp = 54; run.gold = 187;
  run.relics = ['emberHeart', 'warBanner', 'lantern'];
  run.potions = ['fire', 'block', null];
  run.deck.push({ id: 'twin', up: true }, { id: 'venom', up: false },
    { id: 'inflame', up: false }, { id: 'whirl', up: false }, { id: 'ironwall', up: true });
  if (name === 'map') {
    run.floor = 5; run.visited = run.map.slice(0, 6).map((row) => row[0].id);
    run.nodeId = run.map[5][0].id;
    // make the staged path real: link each visited node to the next
    for (let r = 0; r < 5; r++) {
      const from = run.map[r][0];
      if (!from.next.includes(run.map[r + 1][0].id)) from.next.push(run.map[r + 1][0].id);
    }
    return showMap('Floor 6 cleared. The king waits at the top — choose your path.');
  }
  if (name === 'reward') {
    run.floor = 8;
    pendingReward = { gold: 64, potion: 'strength', relic: 'thornCrown',
      choices: ['immolate', 'footwork', 'catalyst'] };
    run.relics.push('thornCrown');
    return showReward('elite');
  }
  const boss = name === 'boss';
  run.floor = boss ? 14 : 9;
  run.nodeId = run.map[run.floor][0].id;
  view = 'combat'; setBackdrop(boss ? 'boss' : 'combat');
  combat = startCombat(run, boss ? 'boss' : 'elite');
  if (!boss) { // a two-enemy mid-game fight reads better than a lone elite
    combat.enemies[0].hp = Math.floor(combat.enemies[0].maxHp * 0.62);
    combat.enemies[0].poison = 5; combat.enemies[0].vuln = 2;
    const extra = startCombat(run, 'battle').enemies[0];
    extra.uid = 1; extra.hp = Math.floor(extra.maxHp * 0.8);
    combat.enemies.push(extra);
  } else {
    combat.enemies[0].hp = 168; combat.enemies[0].str = 2; combat.enemies[0].block = 12;
  }
  beginTurn(run, combat);
  combat.player.block = 9; combat.player.str = 2;
  combat.hand = [{ id: 'bash', up: true }, { id: 'twin', up: true },
    { id: 'venom', up: false }, { id: 'ironwall', up: true }, { id: 'carnage', up: false }];
  combat.energy = 3;
  renderCombat();
}
if (params.get('shot')) stageShot(params.get('shot'));
else if (params.get('seed')) startRun(seedFromString(params.get('seed')));
else showTitle();
