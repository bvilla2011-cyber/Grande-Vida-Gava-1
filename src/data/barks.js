// Frases ambientales y comentarios espontáneos. Cada frase tiene un id estable para el doblaje.
export const CIVILIAN_BARKS = {
  hit: ['¿Pero tú de qué vas, chaval?', '¡Eh, eh, eh! ¿Qué haces?', 'Pero si yo estaba aquí tranquilo.', 'Tú estás fatal de la cabeza, hermano.'],
  hitAgain: ['¿Otra vez? ¿En serio?', 'Te la estás ganando, ¿eh?', 'A la próxima no lo cuento.'],
  angry: ['¡Ven aquí, que te vas a enterar!', '¿Quieres pelea? ¡Pues toma pelea!', 'Te voy a quitar la tontería a hostias.'],
  flee: ['Yo de aquí me voy.', '¡Que alguien llame a quien sea!', 'Paso, paso, paso…'],
  help: ['¡Ayuda! ¡Que me pega este!', '¡Chavales, venid, que se está liando!'],
  defend: ['¡Eh, déjalo en paz!', '¿Te metes con mi colega? Error.'],
  watch: ['Otra vez el Salex liándola.', '¡Dale, dale!', 'Uy, esa ha dolido.', 'Ni con el apocalipsis se puede estar tranquilo.', 'Diez euros al del chándal.', 'Madre mía, qué hostia.'],
  noise: ['¡Dejad de hacer ruido, que van a venir los bichos!', '¡Callaos ya, coño!'],
  zombie: ['¡Bichos! ¡Corred!', '¡Que vienen, que vienen!', '¡Cerrad la persiana!'],
  idle: ['Antes estaba mejor Gavà, ¿eh?', '¿Habéis visto al Potri por aquí?', 'El generador del bar hace un ruido que no veas.', 'Mañana dicen que llega agua al mercado.', 'Yo al Barnasud no vuelvo ni loco.', 'Esto antes era todo terrazas, ¿eh?'],
  greet: ['¿Qué pasa, Salex?', 'Ey, campeón.', 'Buenas, chaval.', 'Salex, ¿todo bien?'],
  fear: ['Ese es el que trabaja para Gratrock…', 'No le mires, no le mires.'],
  recovered: ['Ay, mi cabeza…', 'Me cago en… ¿qué ha pasado?'],
  panicLines: ['¡Mi hija está en el cole!', '¡No hay cobertura!', '¿Dónde está la ambulancia?', '¡Ha caído en las casas de Joan Carles!', '¡Dios mío, Dios mío!', '¡Paco! ¡Paco, contesta!'],
  morning: ['Bon dia.', 'Un cortado, cuando puedas.', '¿Has visto el partido de ayer?', 'Qué frío hace hoy, ¿eh?', 'Corre, que pierdes el bus.', 'Hoy hay mercado en la plaza.'],
  phoneNews: ['¿Has visto lo de los hospitales?', 'Dicen que en Bellvitge ha pasado algo raro.', 'Mi cuñada es enfermera y no le dejan salir.'],
  skyLook: ['¿Pero qué coño es eso?', '¡Mira el avión!', '¡Va muy bajo!', '¡Que se cae, que se cae!'],
};

export const SALEX_BARKS = {
  walk: ['Cómo está el barrio, madre mía.', 'Aquí antes había un Mercadona.', 'Qué tranquilidad. Sospechoso.', 'Un día de estos me voy a Castelldefels.', 'Echo de menos el aire acondicionado.'],
  tired: ['Hostia… Dame un segundo.', 'Tengo que volver a hacer cardio.', 'Estoy reventado.'],
  zombie: ['No, hombre, vosotros también no.', '¿Pero de dónde sale tanta gente?', 'Otro que quiere conversación.'],
  afterFight: ['¿Ya está?', 'Pues nada, seguimos.', 'Qué necesidad había.', 'Otro día normal en Gavà.'],
  rain: ['Perfecto. Ahora también llueve.', 'Y yo sin chaqueta.'],
  home: ['Por fin.', 'Mañana no cojo el teléfono.'],
};

export const ZOMBIE_TYPES = {
  errante: { name: 'Errante', hp: 40, speed: 0.9, run: 1.3, detect: 11, dmg: 1, move: 'bite' },
  corredor: { name: 'Corredor', hp: 30, speed: 3.9, run: 4.2, detect: 18, dmg: 0.9, move: 'bite' },
  grandullon: { name: 'Grandullón', hp: 150, speed: 1.1, run: 1.5, detect: 12, dmg: 1, move: 'slam' },
  dormido: { name: 'Dormido', hp: 45, speed: 1.6, run: 2.4, detect: 5, dmg: 1, move: 'bite' },
};

// Id estable para cada frase (para el documento de doblaje)
export function barkId(group, i) { return `${group}_${String(i + 1).padStart(2, '0')}`; }
