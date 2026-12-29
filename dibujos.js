// Dibujos de los productos mientras no tengan foto.
const bot=(x,y,w,h,c,e,t)=>`<g><rect x="${x+w*.32}" y="${y-h*.2}" width="${w*.36}" height="${h*.1}" rx="1.5" fill="${t}"/><path d="M${x+w*.35} ${y-h*.1}h${w*.3}v${h*.06}q${w*.35} ${h*.08} ${w*.35} ${h*.2}V${y+h-3}q0 3-3 3H${x+3}q-3 0-3-3V${y+h*.16}q0-${h*.12} ${w*.35}-${h*.2}z" fill="${c}"/><rect x="${x}" y="${y+h*.36}" width="${w}" height="${h*.3}" fill="${e}"/></g>`;
const svg=s=>`<svg viewBox="0 0 100 72" aria-hidden="true">${s}</svg>`;
const DIBUJOS={
pan_dulce:{c:'#fbd9e0',d:svg('<ellipse cx="50" cy="44" rx="34" ry="21" fill="#c97f3a"/><path d="M18 38a32 22 0 0 1 64 0q-32 13-64 0z" fill="#f4a3b5"/><path d="M34 22q-6 9-6 19M50 17v26M66 22q6 9 6 19" stroke="#fff" stroke-width="3" fill="none"/>')},
pan_simple:{c:'#f6e3bd',d:svg('<rect x="12" y="24" width="76" height="32" rx="16" fill="#d59a4e"/><path d="M28 30l8 13M46 28l8 14M64 28l8 13" stroke="#fbe6c2" stroke-width="5" stroke-linecap="round"/>')},
hielo:{c:'#cfe9f7',d:svg('<path d="M32 16h36l6 46q-24 7-48 0z" fill="#f2fbff" stroke="#6ca9c9" stroke-width="2"/><path d="M36 9l14 8 14-8-5 11H41z" fill="#6ca9c9"/><g fill="#a5d5ec"><rect x="34" y="28" width="13" height="12" rx="2"/><rect x="52" y="30" width="13" height="12" rx="2"/><rect x="38" y="46" width="13" height="12" rx="2"/><rect x="56" y="47" width="11" height="11" rx="2"/></g>')},
pepsi_12:{c:'#cbdcf8',d:svg(bot(41,34,18,34,'#3a1d16','#1450b4','#1450b4'))},
pepsi_1:{c:'#cbdcf8',d:svg(bot(38,22,24,47,'#3a1d16','#1450b4','#1450b4'))},
pepsi_2:{c:'#cbdcf8',d:svg(bot(34,14,32,56,'#3a1d16','#1450b4','#1450b4'))},
gatorade_p:{c:'#ffe0c2',d:svg(bot(40,28,20,40,'#e02b3c','#fff','#f07a13'))},
gatorade_g:{c:'#ffe0c2',d:svg(bot(37,16,26,53,'#2f7fe0','#fff','#f07a13'))}};
