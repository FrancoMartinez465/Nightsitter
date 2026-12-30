// Los dos personajes jugables, de cuerpo entero, dibujados en SVG. La linterna los
// ilumina desde la izquierda y los faros del auto les marcan el borde de atrás.
export const FIGURE = { w: 800, h: 2300, meters: 1.8 }; // tamaño del dibujo y altura en la escena

const RIM = '#e3ecdc';
const strokes = (list, color, width, opacity, extra = '') => `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}" ${extra}>${list.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const lin = (id, stops, dir = 'x2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const down = 'x1="0" y1="0" x2="0" y2="1"';

// Prenda: color de base, sombra del lado derecho, pliegues suaves, trama de la tela y borde de luz
function cloth({ id, d, fill, shade, dark = [], light = [], extra = '', weave = 0.3, fold = 0.36, rim = true }) {
  return `<clipPath id="c-${id}"><path d="${d}"/></clipPath><g clip-path="url(#c-${id})"><path d="${d}" fill="${fill}"/>
  <path d="${shade}" fill="#0b0710" opacity=".5" filter="url(#b22)"/>
  ${strokes(dark, '#0b0710', 13, fold, 'filter="url(#b8)"')}${strokes(light, '#fff', 9, 0.2, 'filter="url(#b8)"')}${extra}
  <rect x="-100" y="380" width="800" height="1920" filter="url(#weave)" opacity="${weave}"/>
  ${rim ? `<path d="${d}" fill="none" stroke="${RIM}" stroke-width="10" opacity=".5" filter="url(#b4)"/>` : ''}</g>`;
}

const defs = `<filter id="b4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="b8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="b22" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="weave" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5 .28" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.05"/></filter>`;

// Mano relajada, con los dedos hacia abajo. x, y es el centro de la muñeca.
const hand = (x, y, flip, skin, line) => `<g transform="translate(${x} ${y}) scale(${flip} 1)">
  <path d="M-27 -14C-31 18 -37 42 -36 66C-37 96 -31 130 -25 146C-21 154 -12 154 -10 145C-8 158 3 160 6 149C10 158 20 155 21 143C28 146 33 138 32 126C34 104 32 84 30 66C38 76 40 92 44 104C49 112 57 107 55 96C52 70 44 44 32 26C28 10 27 0 27 -14Z" fill="${skin}"/>
  <path d="M-10 145C-12 122 -13 104 -12 88M6 149C5 124 4 106 4 90M21 143C20 122 19 106 18 92M30 66C26 52 22 44 16 38" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round" opacity=".75"/>
  <path d="M-27 -14C-31 18 -37 42 -36 66" fill="none" stroke="${RIM}" stroke-width="4" opacity=".6"/></g>`;

// Zapatilla vista de frente, con la punta apenas abierta hacia afuera. "high" es la versión de caña alta.
const shoe = (id, flip, { upper, dark, panel, cap, sole, line, lace, high }) => {
  const top = high ? 2030 : 2112;
  const body = high
    ? 'M-124 2030C-126 2070 -134 2100 -144 2132C-156 2160 -170 2182 -174 2206C-176 2228 -160 2240 -112 2240C-62 2240 -44 2230 -42 2206C-42 2180 -48 2156 -48 2132C-48 2100 -46 2070 -46 2030Z'
    : 'M-140 2112C-144 2136 -156 2162 -168 2186C-176 2208 -174 2238 -112 2240C-56 2240 -40 2226 -40 2202C-40 2174 -46 2140 -46 2112Z';
  const rows = high ? [2052, 2072, 2092, 2112, 2132, 2150] : [2126, 2141, 2156, 2170];
  const half = (y) => 15 + (y - top) * (high ? 0.07 : 0.16), mid = (y) => -93 - (y - top) * 0.09;
  return `<g transform="translate(300 0) scale(${flip} 1)"><clipPath id="s-${id}"><path d="${body}"/></clipPath>
  <path d="M-180 2204C-184 2236 -178 2256 -150 2262C-120 2268 -84 2267 -58 2260C-36 2254 -32 2230 -37 2200C-60 2222 -150 2226 -180 2204Z" fill="${sole}"/>
  <path d="M-181 2222C-150 2244 -64 2244 -35 2216" fill="none" stroke="${line}" stroke-width="4"/>
  <path d="M-178 2250C-150 2266 -66 2266 -38 2246L-42 2256C-70 2272 -146 2272 -172 2259Z" fill="#0b0a0c" opacity=".55"/>
  <g clip-path="url(#s-${id})"><path d="${body}" fill="${upper}"/>
    <path d="M-180 ${top}H-122C-126 ${top + 40} -138 2168 -150 2188L-184 2212ZM-30 ${top}H-66C-62 ${top + 40} -56 2166 -50 2186L-30 2210Z" fill="${panel}"/>
    <path d="M-124 ${top}C-128 ${top + 40} -138 2166 -150 2188M-64 ${top}C-62 ${top + 40} -56 2164 -50 2186" fill="none" stroke="${dark}" stroke-width="3" stroke-dasharray="6 4"/>
    <path d="M-112 ${top - 10}H-74L-70 2172C-84 2184 -112 2184 -124 2172Z" fill="${dark}"/>
    <path d="M-178 2222C-170 2186 -142 2174 -106 2174C-70 2174 -44 2184 -36 2216C-60 2246 -150 2248 -178 2222Z" fill="${cap}"/>
    <path d="M-172 2208C-160 2182 -138 2175 -106 2175C-74 2175 -52 2183 -42 2204" fill="none" stroke="${dark}" stroke-width="3.5"/>
    ${high ? '' : [[-126, 2198], [-114, 2194], [-101, 2193], [-88, 2195], [-120, 2208], [-107, 2206], [-94, 2207]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${dark}"/>`).join('')}
    <path d="M-150 2200C-138 2188 -122 2184 -104 2184" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".4" filter="url(#b4)"/>
    <path d="M-78 ${top}C-66 2150 -58 2190 -66 2246H-24V${top}Z" fill="#0b0710" opacity=".34" filter="url(#b8)"/><path d="M-150 ${top - 4}H-36V${top + 12}H-150Z" fill="#0b0710" opacity=".5" filter="url(#b4)"/></g>
  ${rows.map((y, n) => { const h = half(y), m = mid(y), next = rows[n + 1]; return `<path d="M${m - h} ${y}Q${m} ${y + 7} ${m + h} ${y}" fill="none" stroke="#0b0710" stroke-width="8" stroke-linecap="round" opacity=".35" transform="translate(0 3)"/><path d="M${m - h} ${y}Q${m} ${y + 7} ${m + h} ${y}${next ? `M${m - h} ${y}L${mid(next) + half(next)} ${next}` : ''}" fill="none" stroke="${lace}" stroke-width="6.5" stroke-linecap="round"/><circle cx="${m - h - 2}" cy="${y}" r="3" fill="${dark}"/><circle cx="${m + h + 2}" cy="${y}" r="3" fill="${dark}"/>`; }).join('')}
  <path d="M-169 2186C-177 2208 -181 2226 -178 2248" fill="none" stroke="${RIM}" stroke-width="4" opacity=".7" filter="url(#b4)"/></g>`;
};

const pibe = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="2300" viewBox="-100 0 800 2300"><defs>${defs}
${lin('sk', [[0, '#e3b999'], [0.55, '#cf9f80'], [1, '#8d6350']])}
${lin('nk', [[0, '#80573f'], [1, '#bd8b6d']], down)}
${lin('tee', [[0, '#e9b6bb'], [0.55, '#d59da4'], [1, '#93636c']])}
${lin('armL', [[0, '#d6a888'], [1, '#a97a60']])}${lin('armR', [[0, '#a5775e'], [1, '#6d4839']])}
${lin('jean', [[0, '#48586b'], [0.5, '#334051'], [1, '#1a222d']])}
<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2f38"/><stop offset=".5" stop-color="#14161b"/><stop offset="1" stop-color="#08090b"/></linearGradient>
<clipPath id="FC"><path d="M214 232C212 160 250 128 302 128S390 160 388 232C387 292 378 334 358 364C340 391 322 402 303 402S262 391 245 364C225 334 216 292 214 232Z"/></clipPath></defs>
${shoe('pl', 1, { upper: '#e4e0d5', dark: '#6d6a63', panel: '#cf8f98', cap: '#efece2', sole: '#f4f1e6', line: '#cf8f98', lace: '#fffdf4' })}${shoe('pr', -1, { upper: '#aaa79e', dark: '#4b4945', panel: '#925f68', cap: '#b6b3a9', sole: '#c2bfb3', line: '#925f68', lace: '#cbc8bd' })}
${cloth({ id: 'jean', fill: 'url(#jean)', weave: 0.5,
    d: 'M136 1010C122 1080 118 1150 122 1220C130 1380 142 1520 152 1680C156 1860 164 2000 162 2114C190 2130 236 2130 266 2118C274 2000 282 1840 282 1690C288 1560 296 1420 301 1290C306 1420 314 1560 320 1690C320 1840 328 2000 336 2118C366 2130 412 2130 440 2114C438 2000 446 1860 450 1680C460 1520 472 1380 480 1220C484 1150 480 1080 466 1010Z',
    shade: 'M380 1000C410 1300 400 1700 404 2170H520V1000ZM236 1280C262 1500 246 1900 252 2170H292L304 1290Z',
    dark: ['M302 1180C300 1220 300 1260 301 1300', 'M196 1200C236 1230 270 1240 298 1236', 'M410 1196C370 1230 336 1242 306 1240', 'M158 1650C196 1676 240 1672 276 1650', 'M156 1712C196 1730 240 1722 278 1706', 'M326 1660C366 1684 410 1676 446 1656', 'M166 2070C200 2092 236 2086 268 2070', 'M336 2074C370 2094 410 2088 440 2072', 'M168 2036C200 2050 236 2046 268 2034'],
    light: ['M170 1240C184 1400 192 1540 200 1640', 'M206 1740C210 1860 212 1960 212 2050', 'M352 1260C362 1420 366 1540 370 1640'],
    extra: strokes(['M144 1092C160 1140 178 1150 204 1156', 'M456 1092C442 1140 424 1150 398 1156', 'M302 1040V1190C300 1214 292 1226 284 1232'], '#10161e', 5, 0.8) })}
<path d="M38 716C36 780 38 838 44 890C52 960 62 1030 68 1096H124C130 1030 136 950 132 880C132 830 134 780 134 730Z" fill="url(#armL)"/><path d="M100 740C112 860 108 980 104 1096H130L140 740Z" fill="#4b2c22" opacity=".4" filter="url(#b8)"/>
<path d="M562 716C564 780 562 838 556 890C548 960 538 1030 532 1096H476C470 1030 464 950 468 880C468 830 466 780 466 730Z" fill="url(#armR)"/>
${strokes(['M38 740C36 800 40 860 46 910C54 980 62 1040 67 1090'], RIM, 5, 0.6)}${strokes(['M562 740C564 800 560 860 554 910C546 980 538 1040 533 1090'], RIM, 6, 0.85)}
${hand(96, 1100, 1, 'url(#armL)', '#7a5040')}
<!-- linterna en la mano derecha -->
<path d="M482 1150H526L530 1330L540 1352V1392H468V1352L478 1330Z" fill="#17191b"/><path d="M468 1384H540V1398H468Z" fill="#8f9488"/><path d="M490 1160V1330" stroke="#5a605c" stroke-width="6"/>
<path d="M476 1084C472 1118 466 1146 468 1176C466 1206 474 1226 488 1228C508 1234 532 1228 538 1210C546 1180 540 1130 532 1084Z" fill="#8f6550"/>${strokes(['M470 1160C486 1168 506 1168 520 1160', 'M469 1184C486 1192 506 1192 522 1184', 'M474 1208C488 1214 506 1214 520 1208'], '#4b2f24', 5, 0.8)}
<path d="M242 340V452C262 492 342 492 362 452V340Z" fill="url(#nk)"/><path d="M242 366C268 414 338 416 362 366V410C334 436 272 434 242 402Z" fill="#4e3226" opacity=".7" filter="url(#b4)"/>
${cloth({ id: 'tee', fill: 'url(#tee)', weave: 0.18, fold: 0.2,
    d: 'M238 436C200 458 150 468 108 486C66 506 44 560 34 640C30 690 26 720 24 752C56 772 104 782 140 780C142 740 140 710 142 680C146 780 142 900 134 1040C190 1062 410 1062 468 1040C460 900 456 780 460 680C462 710 460 740 462 780C498 782 546 772 578 752C576 720 572 690 568 640C558 560 536 506 494 486C452 468 404 458 366 436C346 482 258 482 238 436Z',
    shade: 'M396 440C424 600 392 820 412 1070H600V440ZM118 560C142 620 146 700 140 800L166 780C170 690 156 610 118 560Z',
    dark: ['M150 640C190 690 214 700 236 700', 'M452 640C424 684 400 700 380 704', 'M150 900C220 946 300 940 372 900', 'M140 984C210 1012 290 1002 350 976', 'M60 620C84 650 108 660 132 660', 'M140 560C146 610 144 650 142 700', 'M462 560C456 610 458 650 460 700'],
    light: ['M96 510C74 560 62 620 58 690', 'M176 520C214 540 250 546 280 546', 'M170 860C230 900 290 896 340 870', 'M164 740C168 820 166 900 160 970'],
    extra: `${strokes(['M26 734C60 754 104 764 140 762', 'M462 762C498 764 542 754 576 734', 'M136 1022C200 1044 400 1044 467 1022'], '#6e424b', 3.5, 0.7)}
    <g fill="#f4f1ea" opacity=".93"><text x="300" y="706" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-weight="800" font-size="58" textLength="270" lengthAdjust="spacingAndGlyphs">NOCTURNO</text><path d="M164 726L438 721L420 739L170 742Z"/></g>` })}
<path d="M236 438C258 492 346 492 368 438" fill="none" stroke="#b67f88" stroke-width="15"/><path d="M236 434C258 486 346 486 368 434" fill="none" stroke="#efc6ca" stroke-width="3"/>
<!-- orejas -->
<path d="M216 236C198 226 192 246 197 268C201 290 210 304 222 298Z" fill="#d6a688"/><path d="M212 250C203 248 204 268 213 282" stroke="#9c6a54" stroke-width="4" fill="none"/>
<path d="M386 236C404 226 410 246 405 268C401 290 392 304 380 298Z" fill="#8a5f4c"/>
<!-- cara -->
<path d="M214 232C212 160 250 128 302 128S390 160 388 232C387 292 378 334 358 364C340 391 322 402 303 402S262 391 245 364C225 334 216 292 214 232Z" fill="url(#sk)"/>
<g clip-path="url(#FC)"><g filter="url(#b8)">
<path d="M340 120C348 200 340 250 352 290C360 320 340 370 312 410H400V120Z" fill="#6b4637" opacity=".45"/>
<path d="M214 290C228 330 256 352 268 356C286 340 322 340 338 356C352 350 376 326 388 290V410H214Z" fill="#5a5450" opacity=".2"/>
<path d="M232 296C240 326 252 344 262 352C250 330 244 312 232 296Z" fill="#a87559" opacity=".5"/>
<path d="M208 150H396V214C340 186 262 190 208 226Z" fill="#6b4637" opacity=".5"/>
</g></g>
<!-- ojos -->
<g><path d="M238 254C248 243 270 243 280 256C268 263 248 263 238 254Z" fill="#e9e2d8"/><circle cx="260" cy="253" r="7.6" fill="#33211a"/><circle cx="257" cy="250" r="2" fill="#fff"/><path d="M236 254C247 241 271 241 282 256" stroke="#241712" stroke-width="4" fill="none"/>
<path d="M324 256C334 243 356 243 366 254C356 263 336 263 324 256Z" fill="#c4b9ac"/><circle cx="345" cy="253" r="7.6" fill="#281a14"/><circle cx="342" cy="250" r="1.8" fill="#eee"/><path d="M322 256C333 241 357 241 368 254" stroke="#1c120e" stroke-width="4" fill="none"/>
<path d="M243 270C254 276 268 275 276 270M328 270C338 276 352 275 361 270" stroke="#8d5e4a" stroke-width="3" fill="none" opacity=".7"/></g>
<!-- cejas -->
<path d="M230 230C246 217 270 217 286 226L285 235C268 228 248 228 231 237Z" fill="#17130f"/><path d="M320 226C336 217 358 217 374 230L373 237C356 228 338 228 321 235Z" fill="#100d0b"/>
<!-- nariz -->
<path d="M305 240C308 270 314 292 320 304C318 314 308 317 300 317C312 296 304 268 305 240Z" fill="#7d5342" opacity=".75"/><path d="M299 246C298 272 296 290 294 302" stroke="#f0cdb1" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M283 308C290 317 312 319 321 308" stroke="#6f4636" stroke-width="4" fill="none" stroke-linecap="round"/>
<!-- boca -->
<path d="M270 347C284 338 294 337 302 341C310 337 320 338 334 347C318 351 286 351 270 347Z" fill="#a9625c"/><path d="M270 347C288 352 316 352 334 347C324 363 312 367 302 367S280 363 270 347Z" fill="#c67f78"/><path d="M268 347C286 352 318 352 336 347" stroke="#5e2f2c" stroke-width="3" fill="none"/><path d="M286 357C294 361 304 361 310 358" stroke="#e0a49b" stroke-width="3" fill="none" opacity=".7"/>
<!-- pelo -->
<path d="M206 250C196 196 198 150 222 120C246 88 300 76 342 88C384 100 408 136 402 190C401 214 398 234 394 250C390 226 384 206 376 192C360 196 340 190 326 178C330 188 334 194 338 198C312 196 286 184 270 172C258 190 236 202 226 206C220 220 218 238 218 254Z" fill="url(#hr)"/>
<path d="M232 136C262 104 312 98 352 116M222 166C246 132 300 118 350 142M262 170C290 150 340 148 380 172M218 196C228 172 244 160 258 154" stroke="#59606d" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75"/>
<path d="M326 178C344 184 362 184 378 178M270 172C290 184 312 192 332 194" stroke="#08090b" stroke-width="4" fill="none"/>
<!-- anteojos -->
<g fill="#cfe0dd18" stroke="#0b0c0e" stroke-width="7" stroke-linejoin="round"><path d="M226 236C244 230 272 231 289 236C291 256 287 280 276 285C260 289 244 288 236 283C228 274 225 254 226 236Z"/><path d="M315 236C332 231 360 230 378 236C379 254 376 274 368 283C360 288 344 289 328 285C317 280 313 256 315 236Z"/><path d="M289 244C296 239 308 239 315 244" fill="none"/><path d="M226 241L207 238M378 241L397 238" fill="none"/></g>
<path d="M238 243L252 241L242 268Z" fill="#fff" opacity=".28"/><path d="M328 243L340 241L332 262Z" fill="#fff" opacity=".18"/>
${strokes(['M340 88C384 100 410 138 404 200', 'M206 214C198 170 206 138 228 114'], RIM, 5, 0.75, 'filter="url(#b4)"')}
</svg>`;

// Mechones del pelo largo: van de la raíz oscura a las puntas claras
const locks = (side) => Array.from({ length: 15 }, (_, i) => {
  const t = i / 14, x = (v) => (300 + side * v).toFixed(0);
  return `M${x(5 + t * 14)} ${(112 + t * 6).toFixed(0)}C${x(52 + t * 34)} ${(150 - t * 22).toFixed(0)} ${x(74 + t * 30)} ${220 - i} ${x(76 + t * 32)} 300C${x(76 + t * 40)} 430 ${x(66 + t * 62)} 560 ${x(78 + t * 48)} ${(690 + Math.sin(i * 2.3) * 34).toFixed(0)}`;
});

const mina = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="2300" viewBox="-100 0 800 2300"><defs>${defs}
${lin('sk', [[0, '#e6b795'], [0.55, '#cd9b7b'], [1, '#8a5e4c']])}
${lin('nk', [[0, '#76503d'], [1, '#b98869']], down)}
${lin('sw', [[0, '#ab4d2f'], [0.5, '#883820'], [1, '#481b12']])}
${lin('jean', [[0, '#39475c'], [0.5, '#263143'], [1, '#121923']])}
${lin('armL', [[0, '#dcae8d'], [1, '#ad7d62']])}${lin('armR', [[0, '#a5775e'], [1, '#6d4839']])}
${lin('hl', [[0, '#3a271c'], [0.3, '#65432a'], [0.65, '#9b6a3a'], [1, '#c39257']], down)}
${lin('hd', [[0, '#2a1b13'], [0.35, '#4b301c'], [1, '#8a6038']], down)}
<pattern id="knit" width="800" height="13" patternUnits="userSpaceOnUse"><path d="M0 10C260 14 540 14 800 10" stroke="#2c0f09" stroke-width="4" fill="none" opacity=".55"/><path d="M0 4C260 8 540 8 800 4" stroke="#e08a68" stroke-width="2" fill="none" opacity=".22"/></pattern>
<clipPath id="FC"><path d="M218 236C216 166 252 134 302 134S388 166 386 236C386 290 376 326 354 354C336 376 320 387 302 387S268 376 250 354C228 326 218 290 218 236Z"/></clipPath></defs>
<path d="M208 240C196 160 236 96 304 96S410 160 398 240C398 330 416 440 420 560H184C188 440 208 330 208 240Z" fill="#1d120c"/>
<!-- zapatillas de caña alta -->
${shoe('ml', 1, { upper: '#2b2c31', dark: '#0e0e11', panel: '#34363c', cap: '#e8e3d4', sole: '#efeadb', line: '#a8412c', lace: '#f3eee0', high: true })}${shoe('mr', -1, { upper: '#1d1e22', dark: '#08080a', panel: '#24262b', cap: '#b3aea0', sole: '#bab5a7', line: '#7a2f20', lace: '#bfbaac', high: true })}
${cloth({ id: 'jean', fill: 'url(#jean)', weave: 0.45,
    d: 'M160 960C140 1040 128 1110 130 1180C136 1340 156 1500 168 1660C166 1800 174 1940 172 2066C200 2078 236 2078 262 2068C270 1940 280 1800 280 1670C288 1540 296 1400 301 1270C306 1400 314 1540 322 1670C322 1800 330 1940 338 2068C364 2078 402 2078 428 2066C426 1940 434 1800 432 1660C444 1500 464 1340 470 1180C472 1110 460 1040 440 960Z',
    shade: 'M376 950C404 1300 392 1700 396 2100H520V950ZM238 1260C264 1500 246 1850 250 2100H290L304 1270Z',
    dark: ['M302 1160C300 1200 300 1240 301 1280', 'M190 1180C230 1212 268 1222 298 1216', 'M414 1178C374 1212 336 1222 306 1220', 'M172 1636C206 1660 244 1656 276 1636', 'M172 1690C208 1706 244 1700 278 1686', 'M326 1640C360 1662 400 1656 430 1638', 'M176 2010C206 2028 238 2024 262 2010', 'M338 2012C366 2030 402 2026 428 2010'],
    light: ['M176 1210C192 1370 206 1500 212 1620', 'M214 1720C218 1830 218 1920 216 1990', 'M354 1240C362 1400 366 1520 370 1620'],
    extra: strokes(['M154 1060C168 1104 188 1112 212 1116', 'M446 1060C432 1104 412 1112 388 1116'], '#0a0f16', 5, 0.8) })}
${hand(98, 1096, 1, 'url(#armL)', '#7f5543')}${hand(502, 1096, -1, 'url(#armR)', '#3f281f')}
<path d="M250 340V460H354V340Z" fill="url(#nk)"/><path d="M250 362C274 408 330 408 354 362V402C330 424 274 422 250 396Z" fill="#4e3226" opacity=".7" filter="url(#b4)"/>
${cloth({ id: 'sw', fill: 'url(#sw)', weave: 0.35,
    d: 'M248 436C212 458 164 468 126 488C88 510 70 566 62 640C52 740 44 850 50 940C54 1000 60 1050 66 1094C86 1104 116 1104 134 1096C142 1030 152 950 156 880C160 820 164 760 166 700C172 780 172 850 162 920C158 950 154 980 152 1010C200 1032 402 1032 450 1010C448 980 444 950 440 920C430 850 430 780 436 700C438 760 442 820 446 880C450 950 460 1030 468 1096C486 1104 516 1104 536 1094C542 1050 548 1000 552 940C558 850 550 740 540 640C532 566 514 510 476 488C438 468 392 458 356 436C334 462 270 462 248 436Z',
    shade: 'M392 440C420 600 384 820 404 1050H600V440ZM132 600C160 700 150 900 128 1100L160 1080C172 900 176 700 132 600Z',
    dark: ['M172 660C206 700 236 706 262 700', 'M432 660C404 700 380 710 356 708', 'M172 860C226 900 300 896 372 860', 'M160 950C220 976 300 970 360 944', 'M58 820C84 846 118 846 154 824', 'M54 900C84 924 116 922 148 900', 'M448 824C480 850 516 846 548 822', 'M166 580C170 640 168 690 166 740', 'M436 580C432 640 434 690 436 740'],
    light: ['M112 512C90 570 80 640 74 720', 'M70 760C64 840 66 900 72 970', 'M196 520C226 540 256 548 280 548', 'M190 820C236 854 290 850 336 826'],
    extra: `<rect x="-100" y="430" width="800" height="700" fill="url(#knit)"/>${strokes(['M154 978C210 1000 392 1000 447 978', 'M60 1052C84 1062 114 1062 138 1054', 'M464 1054C488 1062 518 1062 541 1052'], '#250c07', 7, 0.7)}` })}
<path d="M246 424C268 446 336 446 358 424L368 456C336 482 268 482 236 456Z" fill="#9a4128"/><path d="M322 440C338 438 350 432 358 424L368 456C356 466 342 472 326 474Z" fill="#3c160e" opacity=".6"/><path d="M246 424C268 446 336 446 358 424" stroke="#c9694a" stroke-width="3" fill="none"/>
<!-- cara -->
<path d="M218 236C216 166 252 134 302 134S388 166 386 236C386 290 376 326 354 354C336 376 320 387 302 387S268 376 250 354C228 326 218 290 218 236Z" fill="url(#sk)"/>
<g clip-path="url(#FC)"><g filter="url(#b8)"><path d="M344 126C350 206 344 250 354 288C360 320 340 362 312 398H404V126Z" fill="#5e3b2e" opacity=".42"/><path d="M206 130H400V188C366 180 332 160 304 140C276 166 246 190 206 214Z" fill="#5e3b2e" opacity=".42"/><path d="M228 290C240 322 252 336 264 344C256 322 246 304 228 290Z" fill="#b07a5c" opacity=".45"/><ellipse cx="254" cy="300" rx="24" ry="13" fill="#d47d64" opacity=".25"/></g></g>
<!-- ojos almendrados -->
<path d="M236 254C248 242 270 243 284 259C270 266 250 265 236 254Z" fill="#ebe3d8"/><circle cx="261" cy="254" r="8.4" fill="#2d1b12"/><circle cx="257" cy="250" r="2.3" fill="#fff"/><path d="M230 249C246 238 272 240 286 260" stroke="#1a100b" stroke-width="4.6" fill="none" stroke-linecap="round"/>
<path d="M320 259C334 243 356 242 368 254C354 265 334 266 320 259Z" fill="#c2b7aa"/><circle cx="343" cy="254" r="8.4" fill="#21130c"/><circle cx="339" cy="250" r="1.9" fill="#eee"/><path d="M318 260C332 240 358 238 374 249" stroke="#150c08" stroke-width="4.6" fill="none" stroke-linecap="round"/>
<path d="M242 269C254 275 268 274 278 269M326 269C338 275 352 274 362 268" stroke="#94634d" stroke-width="2.6" fill="none" opacity=".6"/>
<path d="M232 228C248 216 268 217 288 227L287 232C268 225 250 224 233 232Z" fill="#2b1a11"/><path d="M316 227C336 217 356 216 372 228L371 232C354 224 336 225 317 232Z" fill="#20130c"/>
<!-- nariz y boca -->
<path d="M306 246C309 272 314 286 320 297C317 308 308 310 301 310C311 292 305 270 306 246Z" fill="#7a4d3c" opacity=".7"/><path d="M300 252C299 272 298 285 296 294" stroke="#f2cdaf" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><path d="M285 302C292 310 312 311 320 302" stroke="#6b4132" stroke-width="3.6" fill="none" stroke-linecap="round"/>
<path d="M268 338C282 328 294 326 303 331C312 326 324 328 338 338C322 342 284 342 268 338Z" fill="#a04c42"/><path d="M268 338C286 343 320 343 338 338C326 356 314 360 303 360S280 356 268 338Z" fill="#c76f60"/><path d="M266 338C284 343 322 343 340 338" stroke="#54241e" stroke-width="3" fill="none"/><path d="M288 350C296 353 306 353 312 351" stroke="#e8a392" stroke-width="3.4" fill="none" opacity=".75"/>
<path d="M304 98C250 94 210 134 204 210C198 300 184 420 168 560C162 620 166 676 176 720C190 700 198 726 212 700C224 716 226 690 230 660C240 600 246 540 238 470C232 400 214 330 222 268C230 214 276 184 304 142Z" fill="url(#hl)"/>
<path d="M304 98C358 94 398 134 402 210C408 300 422 420 438 550C444 610 440 670 430 716C418 694 408 718 396 692C384 704 380 670 376 640C366 590 362 530 368 470C376 400 394 330 384 268C376 214 332 184 304 142Z" fill="url(#hd)"/>
<clipPath id="hc"><path d="M304 98C250 94 210 134 204 210C198 300 184 420 168 560C162 620 166 676 176 720C190 700 198 726 212 700C224 716 226 690 230 660C240 600 246 540 238 470C232 400 214 330 222 268C230 214 276 184 304 142C332 184 376 214 384 268C394 330 376 400 368 470C362 530 366 590 376 640C380 670 384 704 396 692C408 718 418 694 430 716C440 670 444 610 438 550C422 420 408 300 402 210C398 134 358 94 304 98Z"/></clipPath>
<g clip-path="url(#hc)">${strokes(locks(-1).filter((_, i) => i % 2), '#e8bd7c', 2.4, 0.38)}${strokes(locks(-1).filter((_, i) => !(i % 2)), '#1c0f08', 3, 0.32)}${strokes(locks(1).filter((_, i) => i % 2), '#c08e50', 2.2, 0.4)}${strokes(locks(1).filter((_, i) => !(i % 2)), '#120905', 3.4, 0.6)}
<path d="M222 268C214 330 232 400 238 470C246 540 240 600 230 660" fill="none" stroke="#120905" stroke-width="16" opacity=".5" filter="url(#b8)"/><path d="M212 200C236 176 262 160 292 150" fill="none" stroke="#f0cf9c" stroke-width="14" opacity=".28" filter="url(#b8)"/></g>
<path d="M304 99V142" stroke="#170d08" stroke-width="3.5"/>
${strokes(['M334 101C376 112 401 156 403 214C408 300 422 400 437 530', 'M203 214C208 150 238 110 284 100'], RIM, 5, 0.75, 'filter="url(#b4)"')}
</svg>`;

export const CHARACTERS = [
  { id: 'mina', label: 'Niñera', name: 'Pili', bio: 'Pili, 20 años. Vino de Argentina a cuidar dos chicos por una noche.', svg: mina },
  { id: 'pibe', label: 'Niñero', name: 'Franco', bio: 'Franco, 20 años. Vino de Argentina a cuidar dos chicos por una noche.', svg: pibe },
];
