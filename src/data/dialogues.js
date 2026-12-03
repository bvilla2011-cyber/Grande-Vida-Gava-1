// Diálogos de la campaña. Cada línea: id (nombre del archivo de voz), who (personaje), text, emo (emoción para el doblaje).
// Archivo de voz esperado: assets/audio/voices/<who>/<id>.mp3
export const SPEAKERS = {
  salex: { name: 'Salex', color: '#7fd1ff' }, gratrock: { name: 'Gratrock', color: '#ff8a5c' }, potri: { name: 'Potri', color: '#9be36b' },
  gollais: { name: 'Gollais', color: '#ffd84a' }, alex: { name: 'Alex', color: '#7fd1ff' }, madre: { name: 'Madre', color: '#ffb3c8' },
  presentador: { name: 'Presentador (TV)', color: '#cfcfcf' }, joel: { name: 'Joel', color: '#9be36b' }, desconocido: { name: 'Desconocido', color: '#e0c890' },
  mujer: { name: 'Mujer', color: '#e0c890' }, vecino: { name: 'Vecino', color: '#d0d0d0' }, vecina: { name: 'Vecina', color: '#d0d0d0' }, gratrock26: { name: 'Gratrock', color: '#ff8a5c' }, dependiente: { name: 'Dependiente', color: '#d0b3ff' }, matón: { name: 'Matón', color: '#c9c9c9' },
};
const L = (id, who, text, emo = 'neutral') => ({ id, who, text, emo });

export const M1 = {
  call: [
    L('m1_call_01', 'salex', '¿Qué pasa?', 'somnoliento'),
    L('m1_call_02', 'gratrock', 'Buenos días, campeón. ¿Te pillo ocupado?', 'irónico'),
    L('m1_call_03', 'salex', 'Hombre, estaba durmiendo.', 'molesto'),
    L('m1_call_04', 'gratrock', 'Pues ya no. Pásate por el gimnasio, que tengo una cosita para ti.', 'tranquilo'),
    L('m1_call_05', 'salex', 'Cada vez que me dices eso acabo teniendo problemas.', 'sarcástico'),
    L('m1_call_06', 'gratrock', 'Y cada vez que acabas teniendo problemas, cobras. Venga, espabila.', 'paternal'),
  ],
  wake: [L('m1_wake_01', 'salex', 'Me cago en la puta, qué manera de empezar el día.', 'resignado')],
  gym: [
    L('m1_gym_01', 'gratrock', '¡Hombre! El mismísimo Alex Carpio. Pensaba que te habías muerto.', 'burlón'),
    L('m1_gym_02', 'salex', 'Dame un par de semanas más trabajando contigo y seguramente.', 'sarcástico'),
    L('m1_gym_03', 'gratrock', 'Escucha. ¿Te acuerdas del Potri?', 'serio'),
    L('m1_gym_04', 'salex', '¿El notas ese que se cree empresario?', 'despectivo'),
    L('m1_gym_05', 'gratrock', 'Ese mismo. Tenía que traerme una mercancía ayer y ahora resulta que no sabe nada.', 'molesto'),
    L('m1_gym_06', 'salex', '¿Y qué quieres que haga yo?', 'neutral'),
    L('m1_gym_07', 'gratrock', 'Está en el Paki de la esquina. Ve a buscarlo y déjaselo claro.', 'frío'),
    L('m1_gym_08', 'salex', 'Vale. Pero después no me vengas con que me he pasado.', 'advertencia'),
    L('m1_gym_09', 'gratrock', 'Confío en tu diplomacia.', 'sonriente'),
  ],
  potri: [
    L('m1_potri_01', 'potri', '¡Hombre, Salex! ¿Qué pasa, máquina?', 'eufórico'),
    L('m1_potri_02', 'salex', '¿Dónde está lo de Gratrock?', 'seco'),
    L('m1_potri_03', 'potri', 'Hostia, tío, directamente al grano. ¿No me vas a preguntar qué tal estoy?', 'ofendido'),
    L('m1_potri_04', 'salex', '¿Qué tal estás, Potri?', 'desganado'),
    L('m1_potri_05', 'potri', 'Pues mira, últimamente…', 'animado'),
    L('m1_potri_06', 'salex', 'Perfecto. ¿Dónde está lo de Gratrock?', 'cortante'),
    L('m1_potri_07', 'potri', 'A ver, ha habido una pequeña complicación logística.', 'nervioso'),
    L('m1_potri_08', 'salex', '¿Qué coño has hecho?', 'enfadado'),
    L('m1_potri_09', 'potri', 'Yo nada. Pregúntale a Gollais.', 'evasivo'),
    L('m1_potri_10', 'salex', 'No me vaciles.', 'amenazante'),
    L('m1_potri_11', 'potri', '¿Y si te estoy vacilando qué?', 'chulo'),
  ],
  shopkeeper: [L('m1_dep_01', 'dependiente', '¡Fuera, fuera! ¡Que me vais a romper toda la tienda!', 'alarmado')],
  potriDown: [
    L('m1_potri_12', 'potri', '¡Vale, vale, vale! ¡Para un momento, animal!', 'asustado'),
    L('m1_potri_13', 'salex', '¿Ahora te ha vuelto la memoria?', 'burlón'),
    L('m1_potri_14', 'potri', 'Gollais se llevó todo. Está por la estación. Te lo juro.', 'suplicante'),
    L('m1_potri_15', 'salex', 'Pues haber empezado por ahí.', 'seco'),
    L('m1_potri_16', 'potri', '¡Pero si te lo he dicho al principio, desgraciado!', 'indignado'),
    L('m1_potri_17', 'salex', 'Bueno. Pues ya está.', 'pausa incómoda'),
  ],
  report: [
    L('m1_rep_01', 'salex', 'Ha sido Gollais. Por lo visto está por la estación.', 'neutral'),
    L('m1_rep_02', 'gratrock', 'Ya me lo imaginaba.', 'tranquilo'),
    L('m1_rep_03', 'salex', '¿Y entonces para qué me mandas a buscar al Potri?', 'incrédulo'),
    L('m1_rep_04', 'gratrock', 'Porque quería asegurarme.', 'frío'),
    L('m1_rep_05', 'salex', 'Tú eres increíble, de verdad.', 'exasperado'),
  ],
};

export const M2 = {
  call: [
    L('m2_call_01', 'gratrock', 'Salex, tenemos que solucionar lo de Gollais.', 'serio'),
    L('m2_call_02', 'salex', 'Déjame adivinar. Tengo que ir yo.', 'sarcástico'),
    L('m2_call_03', 'gratrock', 'Cada día estás más listo.', 'irónico'),
    L('m2_call_04', 'salex', 'Me estoy planteando seriamente hacerme autónomo.', 'sarcástico'),
    L('m2_call_05', 'gratrock', 'Ve a la estación. Y esta vez tráeme algo más que una conversación.', 'firme'),
  ],
  road1: [L('m2_road_01', 'salex', 'Hace tiempo que no pasaba por aquí.', 'nostálgico')],
  road2: [L('m2_road_02', 'salex', 'Antes me quejaba de que llegara tarde el tren. Ahora ya ni llega.', 'amargo')],
  zombies: [L('m2_z_01', 'salex', 'Ah, perfecto. Lo que me faltaba.', 'resignado')],
  gollaisCall: [L('m2_gol_01', 'gollais', 'Mira quién ha venido. El empleado del mes.', 'burlón')],
  encounter: [
    L('m2_gol_02', 'salex', 'Cuánto tiempo, Gollais.', 'frío'),
    L('m2_gol_03', 'gollais', 'Seis años de apocalipsis y sigues haciendo recados para el mismo tío.', 'despectivo'),
    L('m2_gol_04', 'salex', 'Y tú sigues siendo igual de gilipollas. Hay cosas que no cambian.', 'seco'),
    L('m2_gol_05', 'gollais', '¿Te ha contado Gratrock qué hay dentro de esas cajas?', 'insinuante'),
    L('m2_gol_06', 'salex', 'Me da igual. Dame las cajas y me voy.', 'impaciente'),
    L('m2_gol_07', 'gollais', 'Claro que te da igual. Nunca preguntas nada.', 'provocador'),
    L('m2_gol_08', 'salex', 'Última vez que te lo digo.', 'amenazante'),
    L('m2_gol_09', 'gollais', 'Venga, campeón. Vamos a ver si todavía te acuerdas de lo que aprendiste en el gimnasio.', 'desafiante'),
  ],
  gollaisTaunts: [
    L('m2_tg_01', 'gollais', '¡Venga, Salex, que te estás oxidando!', 'burlón'),
    L('m2_tg_02', 'gollais', '¡Antes eras bastante mejor!', 'burlón'),
    L('m2_tg_03', 'gollais', '¿También te paga por hacer el ridículo?', 'provocador'),
  ],
  salexTaunts: [
    L('m2_ts_01', 'salex', 'Hablas demasiado, hermano.', 'agitado'),
    L('m2_ts_02', 'salex', 'Te tenía ganas desde hace tiempo.', 'rabioso'),
    L('m2_ts_03', 'salex', '¿No eras tan bueno?', 'burlón'),
  ],
  box: [
    L('m2_box_01', 'gollais', 'Abre la caja, Alex.', 'agotado'),
    L('m2_box_02', 'salex', '¿Qué?', 'confuso'),
    L('m2_box_03', 'gollais', 'Que abras la puta caja.', 'serio'),
  ],
  reveal: [
    L('m2_rev_01', 'salex', '¿De dónde has sacado esto?', 'conmocionado'),
    L('m2_rev_02', 'gollais', 'Eso se lo preguntas a tu jefe.', 'serio'),
    L('m2_rev_03', 'salex', '¿Qué coño sabe Gratrock de mi familia?', 'furioso'),
    L('m2_rev_04', 'gollais', 'Bastante más que tú.', 'grave'),
  ],
  answer: [
    L('m2_ans_01', 'gratrock', '¿Ya lo tienes, campeón?', 'tranquilo'),
    L('m2_ans_02', 'salex', '… Sí. Ahora voy.', 'contenido'),
    L('m2_ans_03', 'gratrock', 'Así me gusta. Sin hacer preguntas.', 'satisfecho'),
  ],
  ignore: [L('m2_ign_01', 'salex', 'Ahora no, Gratrock. Ahora no.', 'tenso')],
  listen: [
    L('m2_lis_01', 'gollais', 'El convoy no se perdió, Alex. Lo pararon antes de Castelldefels.', 'confidencial'),
    L('m2_lis_02', 'gollais', 'Si quieres saber quién, búscame en Can Tintorer. Solo.', 'serio'),
  ],
  outro: [L('m2_out_01', 'salex', 'Esto no se queda así.', 'decidido')],
};

// ---------- PRÓLOGO · El último día normal (3 de diciembre de 2026) ----------
export const P0 = {
  wake: [L('p0_casa_01', 'madre', '¡Alex! ¡Son y diez! ¡Que vas a llegar tarde otra vez!', 'gritando desde la cocina'), L('p0_casa_02', 'alex', '¡Que ya estoy despierto!', 'adormilado, gritando'), L('p0_casa_03', 'alex', 'Cinco minutos más y me levanto…', 'en voz baja')],
  kitchen: [L('p0_casa_04', 'madre', 'Tienes el desayuno en la mesa. Y no te lo comas de pie.', 'cariñosa, con prisa')],
  tv: [L('p0_tv_01', 'presentador', 'Las autoridades sanitarias investigan varios incidentes registrados durante la madrugada en distintos hospitales del área metropolitana de Barcelona.', 'informativo, neutro')],
  tvMom: [L('p0_casa_05', 'madre', 'Cada día están peor las noticias.', 'resignada, cambiando de canal')],
  bye: [L('p0_casa_06', 'madre', 'Alex, acuérdate de volver pronto, que hoy comemos todos juntos.', 'cálida'), L('p0_casa_07', 'alex', 'Vale, luego nos vemos.', 'despreocupado')],
  call: [L('p0_joel_01', 'joel', '¿Dónde estás, loco?', 'risueño'), L('p0_joel_02', 'alex', 'Acabo de salir de casa.', 'normal'), L('p0_joel_03', 'joel', '¿Has estudiado para el examen?', 'pícaro'), L('p0_joel_04', 'alex', '¿Qué examen?', 'alarmado'), L('p0_joel_05', 'joel', 'El de hoy, subnormal.', 'burlón'), L('p0_joel_06', 'alex', 'Me cago en la puta.', 'agobiado'), L('p0_joel_07', 'joel', '¡Jajaja! Corre, anda.', 'riéndose'), L('p0_joel_08', 'alex', 'Jajaja… Voy, voy.', 'riéndose')],
  argue: [L('p0_arg_01', 'vecino', '¡Que me devuelvas lo que me debes!', 'lejano, enfadado'), L('p0_arg_02', 'vecina', '¡Que no tengo nada, déjame en paz!', 'lejano, gritando')],
  sky: [L('p0_sky_01', 'vecino', '¿Pero qué coño es eso?', 'asustado, mirando al cielo'), L('p0_sky_02', 'vecina', '¡Mira el avión!', 'gritando')],
  stranger: [L('p0_crash_01', 'desconocido', '¡Eh! ¡Chaval! ¿Me escuchas?', 'preocupado, amortiguado')],
  afterCrash: [L('p0_crash_02', 'alex', '¿Qué… qué coño acaba de pasar?', 'aturdido')],
  callMom: [L('p0_caos_01', 'alex', 'Vamos, mamá, cógelo…', 'angustiado')],
  infected: [L('p0_caos_02', 'mujer', '¿Señor? ¿Se encuentra bien?', 'preocupada'), L('p0_caos_03', 'alex', '¿Pero qué le pasa a ese tío?', 'horrorizado')],
  home: [L('p0_tarde_01', 'alex', '¿Mamá?', 'inquieto'), L('p0_tarde_02', 'alex', '¿Hay alguien?', 'con miedo')],
  tvAlert: [L('p0_tv_02', 'presentador', 'Protección Civil pide a la población de Gavà, Viladecans y Castelldefels que se dirija a los puntos de evacuación. Repetimos: diríjanse a los puntos de evacuación.', 'urgente')],
  wait: [L('p0_evac_01', 'alex', '¡Esperad! ¡Eh! ¡Esperad!', 'gritando, corriendo')],
  momCall: [L('p0_evac_02', 'alex', '¡Mamá! ¿Dónde estás? Estoy en la estación.', 'desesperado'), L('p0_evac_03', 'madre', 'Alex… cariño… estamos en…', 'con interferencias, angustiada'), L('p0_evac_04', 'alex', '¿Mamá? ¿Me escuchas?', 'roto')],
  gratrock: [L('p0_gr_01', 'gratrock26', '¡Alex!', 'llamándolo entre la gente'), L('p0_gr_02', 'gratrock26', '¿Qué haces aquí solo?', 'serio'), L('p0_gr_03', 'alex', 'Mi familia estaba en ese convoy. Tengo que encontrarla.', 'a punto de llorar'), L('p0_gr_04', 'gratrock26', 'Ahora mismo no puedes hacer nada aquí.', 'contenido, mirando la vía'), L('p0_gr_05', 'alex', 'Pero tengo que ir a buscarlos.', 'insistente'), L('p0_gr_06', 'gratrock26', 'Escúchame. Vente conmigo. Te prometo que vamos a encontrarlos.', 'firme, tranquilizador')],
  ending: [L('p0_fin_01', 'alex', '¿Tú crees que estarán bien?', 'en voz baja, sobre negro'), L('p0_fin_02', 'gratrock26', 'Sí, Alex. Seguro.', 'tras una pausa')],
};
export const NOTE_TEXT = 'Alex, nos están evacuando hacia la estación. Ven en cuanto puedas. Te estamos esperando. Te queremos.';

// Comentarios de Gratrock en exploración libre según el estado de la historia
export const GRATROCK_IDLE = {
  base: [L('gr_idle_01', 'gratrock', '¿Qué haces aquí parado? El dinero no se gana mirando.', 'burlón'), L('gr_idle_02', 'gratrock', 'Si entrenas un poco no te vendrá mal, campeón.', 'paternal')],
  trust: [L('gr_idle_03', 'gratrock', 'Buen trabajo con lo de Gollais. Así se hace.', 'satisfecho')],
  doubt: [L('gr_idle_04', 'gratrock', 'Te noto raro, Salex. ¿Hay algo que me quieras contar?', 'suspicaz')],
};
export const SHOP_LINES = {
  hello: [L('dep_hi_01', 'dependiente', 'Hola, hola. ¿Qué te pongo?', 'amable'), L('dep_hi_02', 'dependiente', 'Hoy hay bocadillos. Mañana, quién sabe.', 'amable')],
  bye: [L('dep_bye_01', 'dependiente', 'Venga, cuídate, ¿eh?', 'amable')],
};
