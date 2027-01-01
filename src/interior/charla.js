// Las charlas con Noah y Emily: antes de cenar, cuando se los llama a la mesa y mientras comen.
// Cada renglón: quién habla y qué dice. Un número son segundos de silencio.
// { ask: [[respuesta, renglones], ...], mute: renglones }: el jugador elige con 1 y 2; si no contesta, sigue por "mute".
// { set: 'algo' }: queda anotado, y más adelante se acuerdan. { if: 'algo', then, else }: según lo anotado. { do: 'algo' }: pasa algo en la casa.
// {a|o} cambia según el personaje: niñera | niñero. {yo} es su nombre.
const N = 'nene', E = 'nena', V = 'vos', ANSWER = 12; // segundos para contestar

// Antes de cenar. Cada vez que se les habla sale el tema que sigue
export const BEFORE = {
  nene: [
    [[V, 'Hola. Vos debés ser Noah.'], [N, 'Sí. Tengo seis. Y medio.'], [V, 'Yo soy {yo}. ¿Qué estás dibujando?'], [N, 'La casa. Esta es mamá, este es papá, esta es Emily y este soy yo.'],
      { ask: [
        ['Te quedó hermosa.', [[N, 'Ya sé. Emily dice que el techo está torcido.'], [V, 'Los techos torcidos son los mejores.']]],
        ['¿Y el que está atrás?', [[N, 'Ese no lo dibujé yo.'], [V, '¿Y quién lo dibujó?'], 1, [N, 'No sé. Yo siempre dibujo cuatro.'], { set: 'cinco' }]],
      ], mute: [[N, 'No hablás mucho, vos. Está bien.']] }],
    [[N, 'Tengo hambre. ¿Qué hay de comer?'],
      { ask: [
        ['Milanesas con puré.', [[N, '¿Con puré? ¡Es mi comida preferida del mundo!'], [V, 'La mía también.']]],
        ['Sopa de brócoli.', [[N, 'No.'], [V, 'Con extra brócoli.'], [N, 'Me voy a vivir al bosque.'], [V, 'Es un chiste. Hay milanesas con puré.'], [N, '¡Mal{a|o}!']]],
      ], mute: [[N, 'Que no sea sopa. Por favor, que no sea sopa.']] }],
    [[N, '¿Viniste caminando por el bosque?'], [V, 'El último pedazo, sí. Había un árbol cruzado en el camino.'], [N, '¿Y te habló?'],
      { ask: [
        ['¿Quién me iba a hablar?', [[N, 'El que habla como otros.'], [V, '¿Como quién?'], 1, [N, 'Anoche hablaba como mi abuela.'], [V, '¿Y tu abuela dónde está?'], [N, 'En el cielo.']]],
        ['Me pareció escuchar a mi mamá.', [[N, '¿Y le contestaste?'], [V, 'No. Creo que no.'], [N, 'Mejor. Si le contestás, aprende.']]],
      ], mute: [[N, 'Si te habló, no le contestes. Si le contestás, aprende.']] }, { set: 'voz' }],
    [[N, '¿La basura la vas a sacar vos?'], [V, 'Sí, al final de todo. ¿Por?'], [N, 'Papá siempre hace ruido antes de acercarse al contenedor. Por los bichos.'],
      { ask: [
        ['¿Qué bichos?', [[N, 'Unos con cola de rata y un montón de dientes. Llevan a los hijos en la espalda.'], [V, 'Ah. Qué tiernos.'], [N, 'No son tiernos.']]],
        ['Yo no le tengo miedo a nada.', [[N, 'Papá dice lo mismo.'], [V, '¿Ves?'], [N, 'Y después grita.']]],
      ], mute: [[N, 'Yo no iría.']] }],
  ],
  nena: [
    [[E, 'Hola. Yo soy Emily. Vos sos {yo}, ¿no?'], [V, 'Sí. ¿Te avisó tu mamá?'], [E, 'Dejó una nota. Mamá deja notas para todo.'],
      { ask: [
        ['¿Y qué hacías acá arriba?', [[E, 'Contaba los escalones. Siempre los cuento cuando sube alguien.'], [V, '¿Y cuántos son?'], [E, 'Quince.'], 1, [E, 'Recién conté dieciséis.']]],
        ['Qué linda pieza tienen.', [[E, 'El lado ordenado es el mío.'], [V, 'Me lo imaginaba.']]],
      ], mute: [[E, 'Noah habla por los dos. Te vas a dar cuenta.']] }],
    [[V, 'El dibujo que estaba atrás de la nota, ¿lo hiciste vos?'], [E, 'Sí. ¿Te gustó?'],
      { ask: [
        ['Mucho. ¿Pero por qué son cinco?', [[E, 'En la familia somos cuatro.'], [V, 'Por eso te pregunto.'], [E, 'El otro no es de la familia. Nos mira, nada más.'], { set: 'cinco' }]],
        ['Dibujás muy bien.', [[E, 'Gracias. Las manos no me salen. A él se las tuve que hacer más largas.'], [V, '¿A quién?'], 1.2, [E, '¿Ya está la comida?']]],
      ], mute: [[E, 'Si no te gustó, podés decirme.']] }],
    [[E, 'Noah se hace el valiente, pero duerme con la luz prendida.'],
      { ask: [
        ['¿Y vos?', [[E, 'Yo también. Pero es porque él me lo pide.'], [V, 'Claro. Por él.'], [E, 'Por él.']]],
        ['Yo también dormía así.', [[E, '¿Y cuándo la apagaste?'], [V, 'Te aviso cuando la apague.'], [E, 'Me caés bien.']]],
      ], mute: [[E, 'No le digas que te conté.']] }],
    [[E, '¿Mamá te explicó lo de la puerta?'], [V, '¿Qué cosa de la puerta?'], [E, 'Si golpean a la noche, no se abre. Aunque sea ella.'], { set: 'puerta' },
      { ask: [
        ['¿Y si se olvidó la llave?', [[E, 'Mamá no golpea.'], [V, '¿Nunca?'], [E, 'Nunca.']]],
        ['Tranquila, no le abro a nadie.', [[E, 'Prometelo.'], [V, 'Te lo prometo.'], { set: 'promesa' }, [E, 'Bueno. Ahora sí.']]],
      ], mute: [[E, 'Yo te avisé.']] }],
  ],
};
// Cuando ya se habló de todo
export const IDLE = { nene: ['¿Falta mucho para comer?', 'Me falta pintar el cielo. Es lo más largo.', 'Cuando termine, te lo regalo.'], nena: ['¿Ya está la comida?', 'Andá con Noah, que solo se aburre.', 'Estoy bien. Acá arriba se escucha todo.'] };
export const AFTER = { nene: ['Comí tanto que no me puedo levantar.', '¿Hacés milanesas mañana también?', 'Todavía no tengo sueño. Ni un poquito.'], nena: ['Gracias por la cena. Estaba muy rica.', '¿Cerraste bien la puerta?', 'Un ratito más y me acuesto.'] };
// Si te vas en el medio
export const BYE = { nene: '¡Ey! ¡Te estaba contando!', nena: 'Bueno. Después te cuento.' };

// A la mesa
export const CALL = {
  nene: [[V, '¡Noah, a comer!'], [N, '¡Milanesas! ¡Ya voy!'], [V, 'Antes, las manos.'], [N, 'Me las lavé ayer.'], [V, 'Noah.'], [N, 'Bueno, voy.']],
  nena: [[V, 'Emily, ya está la comida.'], [E, 'Qué rico olor. Ahora bajo.'], 0.8, [E, '¿Cuántos platos pusiste?'], [V, 'Tres.'], [E, 'Está bien. Tres.']],
};

// La cena
export const DINNER = [
  1.6, [N, '¡Está buenísima!'], [E, 'Noah, con la boca cerrada.'], 1.4, [E, 'Mamá siempre las quema. No le digas que te dije.'], [V, 'Tu secreto está a salvo conmigo.'], 2,
  [N, '¿Por qué hablás así, vos?'], [V, 'Porque soy de Argentina.'], [N, '¿Eso queda después del pueblo?'], [V, 'Bastante después.'], [E, 'Es otro país, Noah.'], 0.6, [E, '¿Extrañás?'],
  { ask: [
    ['Todos los días.', [[E, 'Nosotros también. Y eso que estamos en casa.']]],
    ['Hoy no. Hoy ceno con ustedes.', [[N, '¡Con nosotros!'], [E, 'Ya escuchamos, Noah.']]],
  ], mute: [[N, 'Cuando alguien extraña, se queda callado. Me lo dijo mamá.']] }, 2.4,
  [V, '¿Y sus papás? ¿Hace mucho que se fueron?'], [N, 'No. Recién, cuando había sol.'], [E, 'Anoche.'], 1.8,
  { ask: [
    ['¿Cómo que anoche?', [[E, 'Hoy. Quise decir hoy.'], [N, 'Emily siempre se confunde.'], [E, 'Sí. Siempre me confundo.']]],
    ['¿Y quién les hizo el almuerzo?', [[N, 'Mamá.'], 1, [E, 'Noah. Comé.']]],
  ], mute: [[E, 'Hoy. Quise decir hoy.']] }, 2.4,
  { if: 'cinco', then: [[N, 'A él no le gusta el puré.'], [V, '¿A quién?'], [E, 'A nadie. Está inventando.'], 1.6] },
  { do: 'knocks' }, 5, [N, '¿Es mamá?'], [E, 'Mamá no golpea.'],
  { ask: [
    ['Voy a ver quién es.', [{ if: 'promesa', then: [[E, 'Me lo prometiste.'], 1, [V, 'Tenés razón. Me quedo acá.']], else: [[E, 'No. Quedate sentad{a|o}. Por favor.'], 1, [V, 'Bueno. Me quedo acá.']] }]],
    ['Nadie se levanta de la mesa.', [[N, '¿Ni para hacer pis?'], [V, 'Ni para hacer pis.']]],
  ], mute: [[E, 'No hagas ruido. Así, como estás.']] }, 2.2,
  [E, 'Ya está. Ya se fue.'], { if: 'voz', then: [[N, 'Esta vez no habló.']] }, 2,
  [N, '¿Hay más puré?'], [V, 'Para vos, siempre.'], 1.4, [N, '¿Mañana podés venir otra vez?'], [V, 'Si tus papás me llaman, vengo.'], [E, 'Te van a llamar.'], 1, [E, 'Siempre llaman a alguien.'], 1.2,
];

const secs = (text) => Math.max(1.7, 1.1 + text.length * 0.058); // lo que se tarda en leerlo

// later(s, fn): con el tiempo del juego. show(quién, texto, segundos). options(textos o null, segundos). event(nombre)
export function createChat({ later, show, options, event, name, girl }) {
  let run = 0, on = null, skip = null, choice = null, held = [], said = new Set(), at = { nene: 0, nena: 0 }, idle = { nene: 0, nena: 0 };
  const fix = (t) => t.replace(/\{yo\}/g, name()).replace(/\{([^|{}]*)\|([^{}]*)\}/g, girl() ? '$1' : '$2');
  const wait = (s, fn) => { const me = run; let gone = false; const once = () => { if (gone || me !== run) return; gone = true; skip = null; fn(); }; later(s, once); return once; };
  function end() { const f = on?.then; if (on?.table) held = []; /* en la mesa ya no viene al caso */ on = null; f?.(); const q = held; held = []; if (!on) for (const [text, s] of q.slice(-1)) show(V, text, s); }
  function step(list) {
    if (!list.length) return end(); const [s, ...rest] = list, next = () => step(rest);
    // Un aviso de la cocina que llegó en el medio se dice entre renglón y renglón
    if (held.length && !on.table) { const [text, t] = held.pop(); held = []; show(V, text, t); wait(t + 0.3, () => step(list)); return; }
    if (typeof s === 'number') return void wait(s, next);
    if (Array.isArray(s)) { const text = fix(s[1]), t = secs(text); show(s[0], text, rest[0]?.ask ? t + ANSWER : t); skip = wait(rest[0]?.ask ? Math.min(t, 1.2) : t + 0.25, next); return; }
    if (s.set) { said.add(s.set); return next(); } if (s.do) { event(s.do); return next(); } if (s.if) return step([...((said.has(s.if) ? s.then : s.else) || []), ...rest]);
    const pick = (i) => { choice = null; options(null); on.done?.(); const [text, more] = s.ask[i] || []; step([...(text ? [[V, text], ...more] : s.mute), ...rest]); };
    options(s.ask.map(([t]) => fix(t)), ANSWER); choice = (i) => { if (!s.ask[i]) return; run++; pick(i); }; wait(ANSWER, () => pick(-1));
  }
  function start(list, o = {}) { stop(); on = o; step(list); }
  function stop() { run++; on = skip = choice = null; held = []; options(null); }
  return {
    get on() { return !!on; }, get who() { return on?.who; }, get choosing() { return !!choice; }, get said() { return said; },
    // Hablarle a uno de los chicos. state: cómo viene la noche
    talk(who, { after = false } = {}) {
      const list = BEFORE[who], n = at[who]; if (after || n >= list.length) { const say = (after ? AFTER : IDLE)[who]; return start([[who, say[idle[who]++ % say.length]]], { who }); }
      let counted = false; const count = () => { if (!counted) { counted = true; at[who]++; } }; start(list[n], { who, done: count, then: count, bye: true });
    },
    call(who) { start(CALL[who], { who }); idle[who] = 0; },
    dinner(then) { start(DINNER, { table: true, then }); },
    // E: pasa al renglón que sigue. 1 y 2: contesta
    next() { if (choice) return; skip?.(); }, answer(i) { choice?.(i); },
    // Te fuiste en el medio
    leave() { const who = on?.bye && on.who; stop(); if (who) show(who, BYE[who], 2.2); }, stop,
    // Lo que piensa el personaje mientras hay una charla, espera. Devuelve si se lo quedó
    hold(text, s) { if (!on) return false; held.push([text, s]); return true; },
    reset() { stop(); said = new Set(); at = { nene: 0, nena: 0 }; idle = { nene: 0, nena: 0 }; },
  };
}
