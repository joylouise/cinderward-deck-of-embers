// Rendering: builds the HTML for cards, fighters, intents and the keep map.
import { RELICS, POTIONS } from './data.js';
import { cardDef, cardText } from './state.js';
import { creatureArt, cardArt } from './art.js';
import { intentDamage } from './combat.js';

export const esc = (s) => String(s).replace(/[&<>"]/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHTML(card, opts = {}) {
  const def = cardDef(card);
  const name = def.name + (card.up ? '+' : '');
  const classes = ['card', def.type, def.rarity === 'rare' ? 'rare' : '',
    opts.unplayable ? 'unplayable' : '', opts.selected ? 'selected' : '',
    opts.static ? 'static' : '', opts.pickable ? 'pickable' : ''].join(' ');
  const rot = opts.rotation ? `transform: rotate(${opts.rotation}deg) translateY(${Math.abs(opts.rotation) * 0.8}px);` : '';
  return `<div class="${classes}" ${opts.index !== undefined ? `data-hand="${opts.index}"` : ''}
      ${opts.data ? opts.data : ''} style="${rot} z-index:${opts.z || 1}"
      title="${esc(def.name)} — ${esc(def.type)}, ${def.cost} energy">
    <div class="cost">${def.cost}</div>
    <div class="cname">${esc(name)}</div>
    <div class="cart">${cardArt(def.art, def.hue)}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${cardText(card)}</div>
    ${opts.hotkey !== undefined ? `<div class="hotkey">${opts.hotkey}</div>` : ''}
  </div>`;
}

export function statusChips(s, isPlayer = false) {
  const chips = [];
  if (s.str) chips.push(`<span class="chip ${s.str > 0 ? 'good' : 'bad'}">💪 ${s.str > 0 ? '+' : ''}${s.str} Str</span>`);
  if (s.dex) chips.push(`<span class="chip ${s.dex > 0 ? 'good' : 'bad'}">🦶 ${s.dex > 0 ? '+' : ''}${s.dex} Dex</span>`);
  if (s.poison) chips.push(`<span class="chip poison">☠ ${s.poison} Poison</span>`);
  if (s.vuln) chips.push(`<span class="chip bad">💥 ${s.vuln} Vuln</span>`);
  if (s.weak) chips.push(`<span class="chip bad">🌀 ${s.weak} Weak</span>`);
  if (isPlayer && s.plated) chips.push(`<span class="chip good">🛡 Plated ${s.plated}</span>`);
  if (isPlayer && s.intangible) chips.push(`<span class="chip good">👻 Intangible ${s.intangible}</span>`);
  if (isPlayer && s.strPerTurn) chips.push(`<span class="chip good">🔥 +${s.strPerTurn} Str/turn</span>`);
  return chips.join('');
}

export function intentHTML(combat, enemy) {
  const it = enemy.intent;
  if (!it) return '';
  const dmg = intentDamage(combat, enemy);
  let icon = '❓'; let label = ''; let cls = '';
  if (it.kind === 'atk' || it.kind === 'atkdebuff') {
    icon = '⚔️'; cls = 'atk';
    label = `${dmg.dmg}${dmg.hits > 1 ? ` ×${dmg.hits}` : ''}`;
    if (it.vuln) label += ' 💥'; if (it.weak) label += ' 🌀';
  } else if (it.kind === 'def') { icon = '🛡️'; cls = 'def'; label = `${it.block}`; }
  else if (it.kind === 'defbuff') { icon = '🛡️💪'; cls = 'def'; label = `${it.block}`; }
  else if (it.kind === 'buff') { icon = '💪'; cls = 'buff'; label = `+${it.str} Str`; }
  else if (it.kind === 'debuff') { icon = it.vuln ? '💥' : '🌀'; cls = 'debuff';
    label = it.vuln ? `${it.vuln} Vuln` : `${it.weak} Weak`; }
  return `<div class="intent ${cls}" title="Enemy intent">${icon} ${label}</div>`;
}

export function fighterHTML({ id, name, art, hue, hp, maxHp, block, scale = 1, left = 0,
                              intent = '', chips = '', targetable = false, dead = false }) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="fighter ${targetable ? 'targetable' : ''} ${dead ? 'dead' : ''}"
      id="fighter-${id}" ${id !== 'hero' ? `data-enemy="${id}"` : ''}
      style="left:${left}px;transform: scale(${scale})">
    ${intent}
    <div class="art">${creatureArt(art, hue)}</div>
    <div class="name">${esc(name)}</div>
    <div style="position:relative">
      ${block > 0 ? `<div class="blockbadge">🛡 ${block}</div>` : ''}
      <div class="hpbar"><div class="fill" style="width:${pct}%"></div>
        <div class="hptext">❤ ${Math.max(0, hp)} / ${maxHp}</div></div>
    </div>
    <div class="statusrow">${chips}</div>
  </div>`;
}

export const NODE_ICONS = { battle: '⚔️', elite: '💀', rest: '🏕️', shop: '🛒',
  event: '❓', treasure: '🎁', boss: '👑' };
export const NODE_LABELS = { battle: 'Battle', elite: 'Elite', rest: 'Rest site',
  shop: 'Shop', event: 'Mystery', treasure: 'Treasure', boss: 'THE CINDER KING' };

export function mapSVG(run, availableIds) {
  const byId = {};
  for (const row of run.map) for (const n of row) byId[n.id] = n;
  let edges = '';
  for (const row of run.map) for (const n of row) for (const to of n.next) {
    const m = byId[to];
    const lit = run.visited.includes(n.id) && run.visited.includes(m.id);
    const open = availableIds.includes(m.id) && (run.nodeId === n.id || run.floor < 0);
    edges += `<line x1="${n.x}" y1="${n.y}" x2="${m.x}" y2="${m.y}"
      stroke="${lit ? '#ffb35c' : open ? '#ff8a3c' : '#5a4030'}"
      stroke-width="${lit || open ? 4 : 2.5}" stroke-dasharray="${lit ? '0' : '7 6'}"
      opacity="${lit || open ? 0.95 : 0.55}"/>`;
  }
  let nodes = '';
  for (const row of run.map) for (const n of row) {
    const avail = availableIds.includes(n.id);
    const visited = run.visited.includes(n.id);
    const current = run.nodeId === n.id;
    // Radii stay well under the 34px row spacing so nodes in a column
    // never overlap the row above or below.
    const r = n.type === 'boss' ? 22 : n.type === 'elite' ? 16 : 14;
    const fill = current ? '#a34d16' : visited ? '#3a2a1c' : avail ? '#4a2c14' : '#241812';
    const stroke = current ? '#ffd166' : avail ? '#ff8a3c' : visited ? '#8a6a44' : '#5a4030';
    nodes += `<g class="map-node ${avail ? 'avail' : ''}" data-node="${n.id}"
        opacity="${visited && !current ? 0.75 : 1}">
      <circle class="ring" cx="${n.x}" cy="${n.y}" r="${r}" fill="${fill}"
        stroke="${stroke}" stroke-width="3"/>
      <text x="${n.x}" y="${n.y + (n.type === 'boss' ? 8 : 6)}" text-anchor="middle"
        font-size="${n.type === 'boss' ? 23 : 16}">${NODE_ICONS[n.type]}</text>
      ${n.type === 'boss' ? `<text x="${n.x}" y="${n.y - r - 13}" text-anchor="middle"
        font-size="19" font-weight="bold" fill="#ffb35c" letter-spacing="2"
        stroke="#120a06" stroke-width="4" paint-order="stroke">👑 THE CINDER KING</text>` : ''}
      ${current ? `<text x="${n.x < 490 ? n.x + r + 8 : n.x - r - 8}" y="${n.y + 5}"
        text-anchor="${n.x < 490 ? 'start' : 'end'}" font-size="15"
        font-weight="bold" fill="#ffd166" stroke="#120a06" stroke-width="4"
        paint-order="stroke">${n.x < 490 ? '◀ YOU' : 'YOU ▶'}</text>` : ''}
    </g>`;
  }
  return `<svg id="map-svg" viewBox="0 0 980 560" xmlns="http://www.w3.org/2000/svg">${edges}${nodes}</svg>`;
}

export function topStatsHTML(run) {
  const relics = run.relics.map((id) =>
    `<span title="${esc(RELICS[id].name)}: ${esc(RELICS[id].text)}">${RELICS[id].icon}</span>`).join('');
  return `<span class="stat-hp">❤ <b>${run.hp}</b>/${run.maxHp}</span>
    <span class="stat-gold">🪙 <b>${run.gold}</b></span>
    <span class="stat-floor">🏰 Floor <b>${Math.max(0, run.floor + 1)}</b>/15</span>
    <span class="stat-relic">${relics}</span>`;
}

export function potionTitle(id) {
  return id ? `${POTIONS[id].name}: ${POTIONS[id].text}` : 'Empty potion slot';
}
