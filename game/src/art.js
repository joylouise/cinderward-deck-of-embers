// Procedural SVG art: every creature and card illustration is drawn from shapes,
// tinted per-enemy by hue. No image files, no network — the keep paints itself.

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function eyes(h, x, y, gap, r = 4.5) {
  return `<circle cx="${x - gap}" cy="${y}" r="${r}" fill="${hsl(h, 100, 72)}"/>
          <circle cx="${x + gap}" cy="${y}" r="${r}" fill="${hsl(h, 100, 72)}"/>
          <circle cx="${x - gap}" cy="${y}" r="${r * 2.1}" fill="${hsl(h, 100, 60, 0.22)}"/>
          <circle cx="${x + gap}" cy="${y}" r="${r * 2.1}" fill="${hsl(h, 100, 60, 0.22)}"/>`;
}
function horns(h, x, y, spread, len) {
  return `<path d="M${x - spread} ${y} Q${x - spread - len} ${y - len} ${x - spread - len * 0.4} ${y - len * 1.7}"
            fill="none" stroke="${hsl(h, 30, 78)}" stroke-width="7" stroke-linecap="round"/>
          <path d="M${x + spread} ${y} Q${x + spread + len} ${y - len} ${x + spread + len * 0.4} ${y - len * 1.7}"
            fill="none" stroke="${hsl(h, 30, 78)}" stroke-width="7" stroke-linecap="round"/>`;
}
function cloakBody(h, w = 58, top = 62, bottom = 196) {
  return `<path d="M100 ${top} C ${100 - w} ${top + 26}, ${100 - w - 8} ${bottom - 30}, ${100 - w + 6} ${bottom}
           L${100 + w - 6} ${bottom} C ${100 + w + 8} ${bottom - 30}, ${100 + w} ${top + 26}, 100 ${top} Z"
           fill="${hsl(h, 42, 22)}"/>
          <path d="M100 ${top + 8} C ${100 - w * 0.55} ${top + 34}, ${100 - w * 0.6} ${bottom - 26}, ${100 - w * 0.45} ${bottom}
           L${100 + w * 0.45} ${bottom} C ${100 + w * 0.6} ${bottom - 26}, ${100 + w * 0.55} ${top + 34}, 100 ${top + 8} Z"
           fill="${hsl(h, 48, 30)}"/>`;
}
function hood(h, cy = 58, r = 34) {
  return `<circle cx="100" cy="${cy}" r="${r}" fill="${hsl(h, 45, 18)}"/>
          <ellipse cx="100" cy="${cy + 4}" rx="${r * 0.68}" ry="${r * 0.78}" fill="#120a06"/>`;
}
function blade(x, y, angle, len, h) {
  return `<g transform="rotate(${angle} ${x} ${y})">
    <rect x="${x - 3.5}" y="${y - len}" width="7" height="${len}" rx="3" fill="${hsl(h, 25, 82)}"/>
    <polygon points="${x - 3.5},${y - len} ${x + 3.5},${y - len} ${x},${y - len - 16}" fill="${hsl(h, 25, 88)}"/>
    <rect x="${x - 13}" y="${y - 4}" width="26" height="6" rx="3" fill="${hsl(38, 70, 45)}"/>
    <rect x="${x - 3}" y="${y + 2}" width="6" height="17" rx="3" fill="#4a2c17"/></g>`;
}
function flame(x, y, s, h) {
  return `<path d="M${x} ${y - s} C ${x + s * 0.62} ${y - s * 0.3}, ${x + s * 0.5} ${y + s * 0.35}, ${x} ${y + s * 0.55}
           C ${x - s * 0.5} ${y + s * 0.35}, ${x - s * 0.62} ${y - s * 0.3}, ${x} ${y - s} Z"
           fill="${hsl(h, 100, 55)}"/>
          <path d="M${x} ${y - s * 0.42} C ${x + s * 0.34} ${y}, ${x + s * 0.26} ${y + s * 0.34}, ${x} ${y + s * 0.5}
           C ${x - s * 0.26} ${y + s * 0.34}, ${x - s * 0.34} ${y}, ${x} ${y - s * 0.42} Z"
           fill="${hsl(h + 18, 100, 74)}"/>`;
}

const CREATURES = {
  hero: (h) => `${cloakBody(18, 54, 70)}${hood(18, 56, 33)}${eyes(36, 100, 60, 11, 4)}
    <path d="M66 96 Q100 116 134 96 L130 122 Q100 138 70 122 Z" fill="${hsl(38, 65, 42)}"/>
    ${flame(100, 140, 30, 24)}${blade(152, 128, 24, 74, 30)}
    <circle cx="100" cy="140" r="44" fill="${hsl(28, 100, 55, 0.14)}"/>`,
  imp: (h) => `<ellipse cx="100" cy="140" rx="46" ry="56" fill="${hsl(h, 62, 34)}"/>
    <ellipse cx="100" cy="156" rx="30" ry="38" fill="${hsl(h, 70, 46)}"/>
    ${horns(h, 100, 74, 30, 26)}<circle cx="100" cy="82" r="38" fill="${hsl(h, 62, 40)}"/>
    ${eyes(48, 100, 80, 15, 6)}
    <path d="M80 104 Q100 120 122 102 L114 116 L104 106 L94 118 L86 106 Z" fill="#fff3df"/>
    <path d="M58 128 Q26 150 34 182 M142 128 Q174 150 166 182" stroke="${hsl(h, 62, 34)}"
      stroke-width="15" fill="none" stroke-linecap="round"/>${flame(34, 108, 20, h)}${flame(166, 108, 20, h)}`,
  cultist: (h) => `${cloakBody(h, 56, 66)}${hood(h, 54, 36)}${eyes(h, 100, 58, 11, 4)}
    <path d="M100 108 l13 22 l-13 22 l-13 -22 Z" fill="${hsl(h, 80, 68)}"/>
    <circle cx="100" cy="130" r="30" fill="${hsl(h, 90, 62, 0.16)}"/>${blade(148, 140, 140, 46, h)}`,
  hound: (h) => `<ellipse cx="104" cy="142" rx="62" ry="40" fill="${hsl(h, 34, 26)}"/>
    <circle cx="44" cy="116" r="30" fill="${hsl(h, 34, 30)}"/>
    <polygon points="26,96 14,58 44,84" fill="${hsl(h, 34, 22)}"/>
    <polygon points="58,90 62,52 80,84" fill="${hsl(h, 34, 22)}"/>
    ${eyes(20, 40, 112, 11, 4.5)}
    <path d="M18 132 Q40 146 62 134 L54 146 L44 136 L34 148 Z" fill="#fff3df"/>
    ${flame(70, 100, 22, 24)}${flame(108, 92, 26, 24)}${flame(146, 100, 20, 24)}
    <path d="M160 128 Q196 108 190 76" stroke="${hsl(h, 34, 26)}" stroke-width="13" fill="none" stroke-linecap="round"/>
    <rect x="58" y="168" width="15" height="30" rx="7" fill="${hsl(h, 34, 22)}"/>
    <rect x="130" y="168" width="15" height="30" rx="7" fill="${hsl(h, 34, 22)}"/>`,
  golem: (h) => `<rect x="46" y="86" width="108" height="104" rx="20" fill="${hsl(h, 18, 34)}"/>
    <rect x="62" y="34" width="76" height="62" rx="14" fill="${hsl(h, 18, 40)}"/>
    ${eyes(36, 100, 62, 16, 5.5)}
    <path d="M74 84 h52" stroke="${hsl(24, 100, 58)}" stroke-width="5" stroke-linecap="round"/>
    <path d="M60 110 l26 18 l-14 22 M140 104 l-22 24 l16 18" stroke="${hsl(24, 100, 55)}"
      stroke-width="4" fill="none"/>
    <rect x="14" y="96" width="34" height="86" rx="15" fill="${hsl(h, 18, 28)}"/>
    <rect x="152" y="96" width="34" height="86" rx="15" fill="${hsl(h, 18, 28)}"/>
    <circle cx="100" cy="136" r="17" fill="${hsl(26, 100, 58)}"/>
    <circle cx="100" cy="136" r="30" fill="${hsl(26, 100, 55, 0.18)}"/>`,
  witch: (h) => `${cloakBody(h, 52, 78)}${hood(h, 62, 30)}${eyes(h, 100, 66, 10, 4)}
    <polygon points="100,2 138,58 62,58" fill="${hsl(h, 48, 20)}"/>
    <ellipse cx="100" cy="60" rx="52" ry="11" fill="${hsl(h, 48, 26)}"/>
    ${flame(156, 92, 30, h)}<path d="M138 118 L162 196" stroke="#4a2c17" stroke-width="7" stroke-linecap="round"/>`,
  knight: (h) => `<rect x="56" y="84" width="88" height="108" rx="16" fill="${hsl(h, 22, 36)}"/>
    <path d="M62 92 h76 M62 124 h76 M62 156 h76" stroke="${hsl(h, 22, 26)}" stroke-width="6"/>
    <path d="M66 84 V48 a34 34 0 0 1 68 0 V84 Z" fill="${hsl(h, 20, 44)}"/>
    <rect x="76" y="56" width="48" height="9" rx="4" fill="#160c06"/>
    ${eyes(24, 100, 60, 13, 3.6)}
    <path d="M100 14 q26 10 22 34 q-16 -14 -22 -12 q-6 -2 -22 12 q-4 -24 22 -34" fill="${hsl(8, 72, 44)}"/>
    ${blade(158, 120, 18, 84, h)}
    <path d="M30 104 h40 v52 q-20 20 -40 0 Z" fill="${hsl(h, 30, 30)}" stroke="${hsl(38, 65, 45)}" stroke-width="4"/>
    ${flame(50, 128, 16, 24)}`,
  bat: (h) => `<path d="M100 96 Q40 40 8 84 Q34 92 30 118 Q58 106 66 132 Q84 116 100 124
      Q116 116 134 132 Q142 106 170 118 Q166 92 192 84 Q160 40 100 96 Z" fill="${hsl(h, 40, 26)}"/>
    <ellipse cx="100" cy="126" rx="30" ry="38" fill="${hsl(h, 44, 34)}"/>
    <polygon points="80,96 74,66 94,86" fill="${hsl(h, 44, 30)}"/>
    <polygon points="120,96 126,66 106,86" fill="${hsl(h, 44, 30)}"/>
    ${eyes(350, 100, 118, 11, 5)}
    <path d="M88 140 l6 12 l6 -10 l6 10 l6 -12" fill="#fff3df"/>`,
  priest: (h) => `${cloakBody(h, 56, 68)}${hood(h, 56, 34)}${eyes(46, 100, 60, 11, 4)}
    <circle cx="100" cy="24" r="17" fill="none" stroke="${hsl(46, 95, 62)}" stroke-width="5"/>
    ${flame(100, 132, 36, 28)}<path d="M70 168 h60" stroke="${hsl(46, 80, 50)}" stroke-width="6" stroke-linecap="round"/>`,
  brute: (h) => `<ellipse cx="100" cy="138" rx="64" ry="60" fill="${hsl(h, 55, 30)}"/>
    <path d="M52 108 q20 26 8 52 M148 108 q-20 26 -8 52 M100 92 v44" stroke="${hsl(28, 100, 56)}"
      stroke-width="5" fill="none"/>
    <circle cx="100" cy="66" r="36" fill="${hsl(h, 55, 36)}"/>${horns(h, 100, 46, 28, 22)}
    ${eyes(48, 100, 64, 14, 5.5)}
    <path d="M76 90 Q100 104 124 90 L116 104 L104 94 L94 106 L84 94 Z" fill="#fff3df"/>
    <path d="M40 126 Q8 152 20 190 M160 126 Q192 152 180 190" stroke="${hsl(h, 55, 30)}"
      stroke-width="20" fill="none" stroke-linecap="round"/>`,
  duelist: (h) => `${cloakBody(h, 48, 74)}${hood(h, 58, 31)}${eyes(h, 100, 62, 10, 4)}
    <path d="M60 120 Q100 100 140 120 L136 140 Q100 122 64 140 Z" fill="${hsl(h, 60, 52)}"/>
    ${blade(156, 116, 30, 80, h)}${blade(44, 128, -130, 58, h)}`,
  ogre: (h) => `<ellipse cx="100" cy="142" rx="70" ry="58" fill="${hsl(h, 48, 32)}"/>
    <ellipse cx="100" cy="158" rx="44" ry="40" fill="${hsl(h, 58, 44)}"/>
    <circle cx="100" cy="68" r="40" fill="${hsl(h, 48, 38)}"/>${horns(h, 100, 44, 32, 24)}
    ${eyes(48, 100, 66, 16, 6)}
    <path d="M70 94 Q100 112 130 94 L120 112 L106 100 L94 114 L82 100 Z" fill="#fff3df"/>
    ${flame(100, 150, 34, 24)}
    <path d="M34 124 Q2 156 16 194 M166 124 Q198 156 184 194" stroke="${hsl(h, 48, 32)}"
      stroke-width="22" fill="none" stroke-linecap="round"/>`,
  sister: (h) => `${cloakBody(h, 54, 66)}${hood(h, 52, 35)}${eyes(h, 100, 56, 11, 4.5)}
    <circle cx="100" cy="118" r="42" fill="${hsl(h, 85, 60, 0.16)}"/>
    <path d="M100 84 l10 34 l34 10 l-34 10 l-10 34 l-10 -34 l-34 -10 l34 -10 Z" fill="${hsl(h, 85, 72)}"/>
    ${flame(40, 96, 22, h)}${flame(160, 96, 22, h)}`,
  colossus: (h) => `<rect x="38" y="80" width="124" height="114" rx="18" fill="${hsl(h, 16, 32)}"/>
    <rect x="60" y="26" width="80" height="64" rx="12" fill="${hsl(h, 16, 38)}"/>
    ${eyes(200, 100, 56, 17, 6)}
    <path d="M70 78 h60" stroke="${hsl(200, 90, 65)}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="100" cy="132" r="24" fill="${hsl(200, 85, 60)}"/>
    <circle cx="100" cy="132" r="42" fill="${hsl(200, 85, 60, 0.16)}"/>
    <rect x="4" y="90" width="38" height="98" rx="16" fill="${hsl(h, 16, 26)}"/>
    <rect x="158" y="90" width="38" height="98" rx="16" fill="${hsl(h, 16, 26)}"/>
    <path d="M52 100 h96 M52 168 h96" stroke="${hsl(h, 16, 22)}" stroke-width="7"/>`,
  king: (h) => `${cloakBody(8, 66, 76, 200)}${hood(8, 58, 36)}${eyes(42, 100, 62, 12, 5)}
    <path d="M64 40 L74 6 L92 30 L100 2 L108 30 L126 6 L136 40 Z" fill="${hsl(44, 92, 54)}"
      stroke="${hsl(36, 90, 38)}" stroke-width="3"/>
    <circle cx="100" cy="30" r="7" fill="${hsl(350, 85, 55)}"/>
    ${flame(100, 146, 46, 22)}<circle cx="100" cy="146" r="62" fill="${hsl(24, 100, 55, 0.15)}"/>
    ${blade(168, 128, 22, 96, 24)}
    <path d="M52 108 Q100 130 148 108" stroke="${hsl(44, 85, 52)}" stroke-width="7" fill="none"/>`,
};

export function creatureArt(kind, hue) {
  const draw = CREATURES[kind] || CREATURES.imp;
  return `<svg viewBox="0 0 200 205" xmlns="http://www.w3.org/2000/svg" role="img">
    <ellipse cx="100" cy="198" rx="62" ry="9" fill="rgba(0,0,0,.45)"/>${draw(hue)}</svg>`;
}

const ICONS = {
  sword: (h) => blade(100, 66, 38, 62, h), dagger: (h) => blade(100, 62, 42, 44, h),
  axe: (h) => `<path d="M92 96 L116 22" stroke="#5a3a1e" stroke-width="9" stroke-linecap="round"/>
    <path d="M112 14 Q156 30 146 74 Q120 62 104 66 Q98 36 112 14Z" fill="${hsl(h, 30, 76)}"/>`,
  hammer: (h) => `<path d="M84 100 L112 44" stroke="#5a3a1e" stroke-width="9" stroke-linecap="round"/>
    <rect x="78" y="10" width="70" height="34" rx="8" transform="rotate(24 113 27)" fill="${hsl(h, 26, 58)}"/>`,
  mace: (h) => `<path d="M84 102 L108 52" stroke="#5a3a1e" stroke-width="9" stroke-linecap="round"/>
    <circle cx="116" cy="38" r="24" fill="${hsl(h, 30, 62)}"/>
    ${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${116 + 27 * Math.cos(a * Math.PI / 180)}"
      cy="${38 + 27 * Math.sin(a * Math.PI / 180)}" r="6" fill="${hsl(h, 30, 72)}"/>`).join('')}`,
  club: (h) => `<path d="M78 104 Q86 40 118 12 Q148 30 128 66 Q110 96 96 108Z" fill="${hsl(h, 45, 36)}"/>
    <circle cx="116" cy="34" r="6" fill="${hsl(h, 40, 26)}"/><circle cx="104" cy="62" r="5" fill="${hsl(h, 40, 26)}"/>`,
  shield: (h) => `<path d="M100 8 L150 24 V62 Q150 96 100 112 Q50 96 50 62 V24Z" fill="${hsl(h, 45, 42)}"
      stroke="${hsl(h, 60, 68)}" stroke-width="5"/>${flame(100, 62, 30, 26)}`,
  wall: (h) => `<g fill="${hsl(h, 30, 52)}" stroke="${hsl(h, 35, 32)}" stroke-width="3">
    <rect x="36" y="26" width="58" height="26"/><rect x="98" y="26" width="58" height="26"/>
    <rect x="64" y="54" width="58" height="26"/><rect x="36" y="82" width="58" height="26"/>
    <rect x="98" y="82" width="58" height="26"/></g>`,
  fortress: (h) => `<path d="M52 108 V36 h16 V20 h18 v16 h28 V20 h18 v16 h16 v72Z" fill="${hsl(h, 32, 48)}"/>
    <path d="M88 108 V76 a12 12 0 0 1 24 0 v32Z" fill="#160c06"/>`,
  flames: (h) => `${flame(72, 66, 44, h)}${flame(128, 66, 44, h + 14)}`,
  inferno: (h) => `${flame(56, 74, 40, h)}${flame(100, 62, 58, h + 8)}${flame(144, 74, 40, h)}`,
  dart: (h) => `<path d="M44 96 L140 24" stroke="${hsl(h, 60, 55)}" stroke-width="7" stroke-linecap="round"/>
    <polygon points="140,24 116,28 132,44" fill="${hsl(h, 70, 72)}"/>
    <polygon points="44,96 62,92 52,76" fill="${hsl(h, 70, 60)}"/><circle cx="150" cy="88" r="10" fill="${hsl(120, 70, 55)}"/>`,
  boot: (h) => `<path d="M74 14 h34 v52 q34 8 44 28 v14 H74Z" fill="${hsl(h, 45, 38)}"/>
    <rect x="66" y="104" width="92" height="10" rx="5" fill="${hsl(h, 45, 26)}"/>`,
  cloak: (h) => `<path d="M100 12 Q150 30 146 108 L54 108 Q50 30 100 12Z" fill="${hsl(h, 50, 40)}"/>
    <circle cx="100" cy="46" r="17" fill="#160c06"/>${eyes(40, 100, 46, 7, 3)}`,
  wire: (h) => `<path d="M28 88 Q70 30 104 74 T176 44" stroke="${hsl(h, 55, 58)}" stroke-width="6" fill="none"/>
    ${[52, 92, 132].map((x) => `<polygon points="${x},${x === 92 ? 66 : 58} ${x + 9},84 ${x - 9},84"
      fill="${hsl(h, 55, 68)}"/>`).join('')}`,
  smoke: (h) => `<g fill="${hsl(h, 30, 55, 0.85)}"><circle cx="70" cy="74" r="30"/><circle cx="108" cy="56" r="36"/>
    <circle cx="140" cy="80" r="26"/><circle cx="100" cy="88" r="30"/></g>${eyes(h, 104, 66, 13, 4)}`,
  drop: (h) => `<path d="M100 8 C128 48 144 68 144 88 a44 36 0 1 1 -88 0 C56 68 72 48 100 8Z"
    fill="${hsl(h, 80, 48)}"/><ellipse cx="84" cy="84" rx="11" ry="17" fill="${hsl(h, 90, 70, 0.7)}"/>`,
  helm: (h) => `<path d="M52 96 V56 a48 44 0 0 1 96 0 v40Z" fill="${hsl(h, 28, 52)}"/>
    <rect x="66" y="58" width="68" height="10" rx="5" fill="#160c06"/>
    <path d="M100 10 q34 8 30 36 q-20 -16 -30 -14 q-10 -2 -30 14 q-4 -28 30 -36" fill="${hsl(8, 75, 46)}"/>`,
  fist: (h) => `<rect x="62" y="42" width="76" height="58" rx="20" fill="${hsl(h, 62, 52)}"/>
    ${[74, 94, 114, 132].map((x) => `<rect x="${x - 9}" y="22" width="18" height="34" rx="9"
      fill="${hsl(h, 62, 58)}"/>`).join('')}${flame(100, 86, 22, 24)}`,
  cyclone: (h) => `<path d="M44 30 Q100 8 156 30 Q120 48 82 44 Q130 58 140 74 Q104 88 70 80
    Q104 94 100 112 Q84 96 66 92" stroke="${hsl(h, 70, 62)}" stroke-width="9" fill="none" stroke-linecap="round"/>`,
  cloud: (h) => `<g fill="${hsl(h, 55, 46, 0.9)}"><circle cx="68" cy="72" r="30"/><circle cx="106" cy="52" r="38"/>
    <circle cx="142" cy="76" r="27"/></g><circle cx="88" cy="66" r="7" fill="${hsl(120, 80, 70)}"/>
    <circle cx="124" cy="82" r="5" fill="${hsl(120, 80, 70)}"/>`,
  claw: (h) => `${[-34, 0, 34].map((dx) => `<path d="M${100 + dx} 10 Q${112 + dx} 62 ${92 + dx} 108
    Q${84 + dx} 56 ${100 + dx} 10Z" fill="${hsl(h, 72, 56)}"/>`).join('')}`,
  muscle: (h) => `<path d="M58 108 V58 Q58 22 96 20 Q128 20 132 48 L146 34 Q158 62 140 84
    Q126 100 104 96 V108Z" fill="${hsl(h, 66, 52)}"/>`,
  feather: (h) => `<path d="M140 8 Q66 30 56 108 Q128 96 144 30 Q146 16 140 8Z" fill="${hsl(h, 60, 58)}"/>
    <path d="M138 14 Q92 58 58 106" stroke="${hsl(h, 60, 36)}" stroke-width="5" fill="none"/>`,
  scales: (h) => `${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) =>
    `<path d="M${44 + c * 30 + (r % 2) * 15} ${26 + r * 28} a17 17 0 0 0 30 0Z"
      fill="${hsl(h, 45, 44 + r * 7)}" stroke="${hsl(h, 45, 28)}" stroke-width="3"/>`).join('')).join('')}`,
  eye: (h) => `<path d="M22 60 Q100 4 178 60 Q100 116 22 60Z" fill="#f3e7d3"/>
    <circle cx="100" cy="60" r="27" fill="${hsl(h, 75, 52)}"/><circle cx="100" cy="60" r="12" fill="#160c06"/>
    <circle cx="109" cy="50" r="5" fill="#fff"/>`,
  chalice: (h) => `<path d="M62 16 h76 q0 44 -38 50 q-38 -6 -38 -50Z" fill="${hsl(44, 85, 54)}"/>
    <rect x="94" y="66" width="12" height="26" fill="${hsl(44, 85, 46)}"/>
    <rect x="70" y="92" width="60" height="10" rx="5" fill="${hsl(44, 85, 40)}"/>${flame(100, 34, 20, 24)}`,
  ram: (h) => `<circle cx="100" cy="66" r="34" fill="${hsl(h, 40, 46)}"/>${horns(h, 100, 46, 26, 30)}
    ${eyes(40, 100, 62, 12, 4.5)}<path d="M86 88 Q100 96 114 88" stroke="#2b1a0d" stroke-width="5" fill="none"/>`,
  wave: (h) => `${[34, 60, 86].map((y, i) => `<path d="M26 ${y} Q62 ${y - 24} 100 ${y} T174 ${y}"
    stroke="${hsl(h, 75, 58 + i * 8)}" stroke-width="9" fill="none" stroke-linecap="round"/>`).join('')}`,
  fang: (h) => `<path d="M64 12 Q78 70 96 108 Q104 62 100 14Z" fill="#f7ead0"/>
    <path d="M122 12 Q132 58 142 92 Q148 52 146 14Z" fill="#e8d3ab"/>`,
  demon: (h) => `<circle cx="100" cy="64" r="40" fill="${hsl(h, 62, 36)}"/>${horns(h, 100, 40, 30, 30)}
    ${eyes(48, 100, 60, 15, 5.5)}<path d="M74 88 Q100 104 126 88 L116 104 L104 94 L94 106 L84 94Z" fill="#fff3df"/>
    ${flame(100, 122, 24, 22)}`,
  scythe: (h) => `<path d="M70 112 L128 18" stroke="#5a3a1e" stroke-width="8" stroke-linecap="round"/>
    <path d="M128 18 Q182 22 188 66 Q150 40 118 40Z" fill="${hsl(h, 35, 78)}"/>`,
  burst: (h) => `<path d="M100 4 L116 42 L154 22 L140 60 L182 62 L146 86 L172 118 L130 104
    L128 146 L104 112 L78 140 L78 98 L36 108 L60 74 L20 58 L62 48 L44 12 L80 38Z"
    transform="translate(0,-6) scale(1,0.82)" fill="${hsl(h, 95, 56)}"/>`,
  flask: (h) => `<path d="M88 12 h24 v34 l30 52 a14 14 0 0 1 -12 21 H70 a14 14 0 0 1 -12 -21 l30 -52Z"
    fill="${hsl(h, 60, 44, 0.85)}"/><circle cx="88" cy="88" r="8" fill="${hsl(120, 85, 72)}"/>
    <circle cx="112" cy="100" r="6" fill="${hsl(120, 85, 72)}"/><rect x="82" y="6" width="36" height="10" rx="4" fill="#5a3a1e"/>`,
  ghost: (h) => `<path d="M56 112 V58 a44 44 0 0 1 88 0 v54 l-15 -14 l-14 14 l-15 -14 l-14 14 l-15 -14Z"
    fill="${hsl(h, 55, 74, 0.88)}"/>${eyes(h, 100, 58, 14, 5)}
    <ellipse cx="100" cy="82" rx="9" ry="13" fill="#241408"/>`,
};

export function cardArt(icon, hue) {
  const draw = ICONS[icon] || ICONS.sword;
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg" role="img">
    <defs><linearGradient id="g${icon}${hue}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${hsl(hue, 55, 30)}"/>
      <stop offset="1" stop-color="${hsl(hue, 65, 14)}"/></linearGradient></defs>
    <rect width="200" height="120" fill="url(#g${icon}${hue})"/>
    <circle cx="100" cy="60" r="52" fill="${hsl(hue, 90, 60, 0.18)}"/>${draw(hue)}</svg>`;
}
