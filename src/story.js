// La llamada con mamá mientras manejás. Cada línea: quién habla, qué dice y cómo lo dice.
// {a|o} cambia según el personaje: niñera | niñero. Los números son segundos de silencio.
// El último número de algunas líneas de mamá es cuánto se corta la señal, de 0 a 1.
// Voces: si existe src/voces/<número>.mp3 (o <número>-ella / <número>-el), suena sola y marca el ritmo.
const M = 'mama', V = 'vos';
const SCRIPT = [
  6, { do: 'ring' }, 5,
  [V, 'Hola, ma.', 'contento/a de escucharla, manejando'],
  [M, '¡Hola, mi amor! ¿Me escuchás? Se te oye como adentro de un tacho.', 'alegre, hablando fuerte'],
  [V, 'Te escucho, te escucho. Estoy manejando, te puse en altavoz.', 'tranquilo/a, con una sonrisa'],
  [M, '¿Manejando? ¿Con las dos manos en el volante?', 'medio en broma, medio en serio'],
  [V, 'Con las dos manos, ma.', 'resignado/a, con cariño'],
  [M, 'Bueno. ¿Y qué hora es allá?', 'curiosa'],
  [V, 'Las cinco y pico. Ya está bajando el sol.', 'mirando el paisaje'],
  [M, 'Acá son las siete y hace un calor que no se puede creer. Tu papá está tirado en el patio con el perro.', 'quejándose, divertida'],
  [V, '¿Cuál de los dos ronca más?', 'chistoso/a'],
  [M, 'Es un empate.', 'riéndose'], 5,
  [M, 'Contame bien cómo es esto de hoy, que el otro día no te entendí nada.', 'interesada'],
  [V, 'Es una familia que vive en el monte. Salen esta noche y vuelven tarde. Yo cuido a los chicos y listo.', 'natural, como algo simple'],
  [M, '¿Cuántos son?', 'rápida'],
  [V, 'Dos. Emily, que tiene nueve, y Noah, que tiene seis.', 'con ternura'],
  [M, 'Ay, seis. Esa edad es divina. A esa edad vos hablabas sol{a|o}.', 'enternecida'],
  [V, 'Ma.', 'avergonzado/a'],
  [M, '¡Es verdad! Te sentabas en la ventana y charlabas con el patio.', 'riéndose, nostálgica'],
  [V, 'Bueno, espero que Noah me hable a mí.', 'riéndose'], 6,
  [M, '¿Y a los padres los conociste?', 'casual, pero atenta'],
  [V, 'En persona no. Arreglamos todo por mensaje.', 'restándole importancia'],
  [M, '¿Cómo por mensaje? ¿No los viste ni en una foto?', 'preocupada'],
  [V, 'Vi una foto de la casa. Es hermosa, toda de madera y piedra, con balcón.', 'entusiasmado/a'],
  [M, 'Yo te pregunto por la gente y vos me contestás por la casa.', 'seria, con ironía'],
  [V, 'Pagan el triple, ma. Con esto llego al pasaje.', 'convenciéndola, con ilusión'],
  [M, '¿El de Navidad?', 'emocionada, se le ablanda la voz'],
  [V, 'El de Navidad.', 'sonriendo, con emoción'], 3,
  [M, 'Ay, no me digas eso que lloro.', 'con un nudo en la garganta'],
  [V, 'No llores, que te escucha el perro.', 'tierno/a'], 8,
  { do: 'sign' },
  [M, '¿Y es muy lejos?', 'más tranquila'],
  [V, 'Bastante. Hace como media hora que no me cruzo con nadie.', 'mirando alrededor'],
  [M, '¿Nadie, nadie?', 'inquieta'],
  [V, 'Árboles. Muchos árboles.', 'chistoso/a, un poco cansado/a'],
  [M, 'Mandame la ubicación.', 'firme'],
  [V, 'Te la mandé hoy. Igual, allá arriba no hay señal. Hay un radiotelescopio y en toda la zona casi no andan los celulares.', 'explicando'],
  [M, '¿Y si pasa algo?', 'preocupada, bajando la voz'],
  [V, 'En la casa hay teléfono fijo. Te llamo cuando llegue.', 'tranquilizándola'],
  [M, 'Apenas llegues.', 'firme'],
  [V, 'Apenas llegue.', 'paciente, con cariño'], 7,
  [M, 'Che, anoche, ¿me llamaste vos?', 'dudando, baja la voz'],
  [V, '¿Anoche? No. ¿Por qué?', 'extrañado/a'],
  [M, 'Nada. Me desperté como a las tres y te escuché en el patio. Me decías "ma, abrime".', 'confundida, despacio'],
  [V, '¿En el patio?', 'serio/a'],
  [M, 'Sí. Clarito, tu voz. Hasta me levanté.', 'en voz baja'],
  [V, '¿Y?', 'tenso/a'],
  [M, 'Y nada, no había nadie. Lo habré soñado. El perro no quiso salir.', 'queriendo restarle importancia'], 4,
  [V, 'Dejá de cenar tan pesado, ma.', 'risa nerviosa, cortando la tensión'],
  [M, 'Debe ser eso.', 'risa chiquita, poco convencida'], 6,
  { do: 'gravel' },
  [V, 'Uy, acá se termina el asfalto.', 'sorprendido/a'],
  [M, 'Andá despacio, por favor.', 'preocupada'],
  [V, 'Voy despacio.', 'concentrado/a'], 4,
  { do: 'figure' }, 4,
  [V, '¿Qué hace ese tipo ahí?', 'extrañado/a, casi para sí'],
  [M, '¿Qué tipo?', 'alarmada', 0.25],
  [V, 'Había alguien parado entre los árboles. Ya lo pasé.', 'inquieto/a, disimulando'],
  [M, 'Será alguien de la zona.', 'insegura', 0.4],
  [V, 'Sí. Seguro.', 'poco convencido/a'], 6,
  [M, 'Te escucho ent... ¿Hola?', 'entrecortada', 0.8],
  [V, 'Se está yendo la señal, ma.', 'hablando más fuerte'],
  [M, 'Cuidate mucho, mi vida. Y cerr... bien la... noche, ¿me oís?', 'entrecortada, con miedo', 0.9],
  [V, '¿Que cierre qué? ¿Ma?', 'esforzándose por escuchar'],
  { do: 'brake' }, 2,
  [V, 'No. No me digas que está cortado.', 'frenando, fastidiado/a'], 2,
  [V, 'Ma, hay un árbol cruzado en el camino. Voy a tener que seguir a pie.', 'resoplando'],
  [M, 'No te baj...', 'desesperada, se corta de golpe', 1],
  { do: 'drop' }, 2.5,
  [V, '¿Ma? ¿Hola?', 'preocupado/a'], 2.5,
  [V, 'Bueno. No puede ser tan lejos.', 'dándose ánimo, en voz baja'], 2,
];

const files = import.meta.glob('./voces/*.mp3', { eager: true, query: '?url', import: 'default' });
export const voiceFor = (n) => files[`./voces/${n}.mp3`];
const clipFor = (n, girl) => files[`./voces/${n}-${girl ? 'ella' : 'el'}.mp3`] || files[`./voces/${n}.mp3`];

// Arma la línea de tiempo. length(url) da los segundos de cada audio.
export const preload = (girl, length) => schedule(girl, length);
export async function schedule(girl, length) {
  const lines = [], events = {}; let t = 0, n = 0;
  await Promise.all(SCRIPT.filter(Array.isArray).map((_, i) => clipFor(String(i + 1).padStart(2, '0'), girl)).filter(Boolean).map(length)); // todas juntas, para no demorar
  for (const s of SCRIPT) {
    if (typeof s === 'number') { t += s; continue; }
    if (!Array.isArray(s)) { events[s.do] = t; continue; }
    const id = String(++n).padStart(2, '0'), text = s[1].replace(/\{(.*?)\|(.*?)\}/g, girl ? '$1' : '$2'), clip = clipFor(id, girl);
    const real = clip && (await length(clip)), dur = real || Math.max(1.8, 1.1 + text.length * 0.056);
    lines.push({ id, who: s[0], text, tone: s[2], cut: s[3] || 0, clip: real ? clip : null, at: t, end: t + dur }); t += dur + 0.55;
  }
  return { lines, events, length: t };
}
