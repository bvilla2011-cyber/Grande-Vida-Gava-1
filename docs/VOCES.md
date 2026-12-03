# Guion de voces — GVG 1: Grande Vida Gavà

Generado automáticamente con `node tools/gen-voices.mjs`. 203 frases.

Mientras no exista el archivo, el juego reproduce un **murmullo sintetizado distinto para cada personaje** (tono, ritmo, timbre y formantes propios; cada vecino tiene el suyo).

## Cómo añadir una voz

1. Graba o genera el audio (MP3, mono, 44,1 kHz, sin silencios largos al principio).
2. Guárdalo con el **nombre exacto** de la tabla en `assets/audio/voices/<personaje>/`.
3. Añade la ruta relativa a `assets/audio/voices/manifest.json`, por ejemplo:

```json
{ "files": ["salex/m1_call_01.mp3"], "durations": { "salex/m1_call_01.mp3": 1.2 } }
```

El juego solo intenta cargar los archivos que aparecen en el manifiesto, así no hay errores 404 en consola. La duración (segundos) sirve para que el subtítulo y el diálogo esperen justo lo que dura el audio.

Las frases de vecinos (`civilians/`) se comparten entre todos los civiles; si quieres variedad, más adelante se pueden duplicar por voz (hombre/mujer/mayor).

## Madre — `assets/audio/voices/madre/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_casa_01.mp3` | ¡Alex! ¡Son y diez! ¡Que vas a llegar tarde otra vez! | gritando desde la cocina | Prólogo · Despertar |
| `p0_casa_04.mp3` | Tienes el desayuno en la mesa. Y no te lo comas de pie. | cariñosa, con prisa | Prólogo · Cocina |
| `p0_casa_05.mp3` | Cada día están peor las noticias. | resignada, cambiando de canal | Prólogo · Noticias (mamá) |
| `p0_casa_06.mp3` | Alex, acuérdate de volver pronto, que hoy comemos todos juntos. | cálida | Prólogo · Despedida |
| `p0_evac_03.mp3` | Alex… cariño… estamos en… | con interferencias, angustiada | Prólogo · Última llamada |

## Alex — `assets/audio/voices/alex/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_casa_02.mp3` | ¡Que ya estoy despierto! | adormilado, gritando | Prólogo · Despertar |
| `p0_casa_03.mp3` | Cinco minutos más y me levanto… | en voz baja | Prólogo · Despertar |
| `p0_casa_07.mp3` | Vale, luego nos vemos. | despreocupado | Prólogo · Despedida |
| `p0_joel_02.mp3` | Acabo de salir de casa. | normal | Prólogo · Llamada de Joel |
| `p0_joel_04.mp3` | ¿Qué examen? | alarmado | Prólogo · Llamada de Joel |
| `p0_joel_06.mp3` | Me cago en la puta. | agobiado | Prólogo · Llamada de Joel |
| `p0_joel_08.mp3` | Jajaja… Voy, voy. | riéndose | Prólogo · Llamada de Joel |
| `p0_crash_02.mp3` | ¿Qué… qué coño acaba de pasar? | aturdido | Prólogo · Tras el impacto |
| `p0_caos_01.mp3` | Vamos, mamá, cógelo… | angustiado | Prólogo · Llamada a mamá |
| `p0_caos_03.mp3` | ¿Pero qué le pasa a ese tío? | horrorizado | Prólogo · Primer infectado |
| `p0_tarde_01.mp3` | ¿Mamá? | inquieto | Prólogo · Casa vacía |
| `p0_tarde_02.mp3` | ¿Hay alguien? | con miedo | Prólogo · Casa vacía |
| `p0_evac_01.mp3` | ¡Esperad! ¡Eh! ¡Esperad! | gritando, corriendo | Prólogo · El convoy |
| `p0_evac_02.mp3` | ¡Mamá! ¿Dónde estás? Estoy en la estación. | desesperado | Prólogo · Última llamada |
| `p0_evac_04.mp3` | ¿Mamá? ¿Me escuchas? | roto | Prólogo · Última llamada |
| `p0_gr_03.mp3` | Mi familia estaba en ese convoy. Tengo que encontrarla. | a punto de llorar | Prólogo · Gratrock |
| `p0_gr_05.mp3` | Pero tengo que ir a buscarlos. | insistente | Prólogo · Gratrock |
| `p0_fin_01.mp3` | ¿Tú crees que estarán bien? | en voz baja, sobre negro | Prólogo · Final |

## Presentador (TV) — `assets/audio/voices/presentador/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_tv_01.mp3` | Las autoridades sanitarias investigan varios incidentes registrados durante la madrugada en distintos hospitales del área metropolitana de Barcelona. | informativo, neutro | Prólogo · Noticias |
| `p0_tv_02.mp3` | Protección Civil pide a la población de Gavà, Viladecans y Castelldefels que se dirija a los puntos de evacuación. Repetimos: diríjanse a los puntos de evacuación. | urgente | Prólogo · Alerta en la tele |

## Joel — `assets/audio/voices/joel/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_joel_01.mp3` | ¿Dónde estás, loco? | risueño | Prólogo · Llamada de Joel |
| `p0_joel_03.mp3` | ¿Has estudiado para el examen? | pícaro | Prólogo · Llamada de Joel |
| `p0_joel_05.mp3` | El de hoy, subnormal. | burlón | Prólogo · Llamada de Joel |
| `p0_joel_07.mp3` | ¡Jajaja! Corre, anda. | riéndose | Prólogo · Llamada de Joel |

## Vecino — `assets/audio/voices/vecino/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_arg_01.mp3` | ¡Que me devuelvas lo que me debes! | lejano, enfadado | Prólogo · Discusión en la calle |
| `p0_sky_01.mp3` | ¿Pero qué coño es eso? | asustado, mirando al cielo | Prólogo · El avión |

## Vecina — `assets/audio/voices/vecina/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_arg_02.mp3` | ¡Que no tengo nada, déjame en paz! | lejano, gritando | Prólogo · Discusión en la calle |
| `p0_sky_02.mp3` | ¡Mira el avión! | gritando | Prólogo · El avión |

## Desconocido — `assets/audio/voices/desconocido/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_crash_01.mp3` | ¡Eh! ¡Chaval! ¿Me escuchas? | preocupado, amortiguado | Prólogo · Desconocido |

## Mujer — `assets/audio/voices/mujer/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_caos_02.mp3` | ¿Señor? ¿Se encuentra bien? | preocupada | Prólogo · Primer infectado |

## Gratrock — `assets/audio/voices/gratrock26/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `p0_gr_01.mp3` | ¡Alex! | llamándolo entre la gente | Prólogo · Gratrock |
| `p0_gr_02.mp3` | ¿Qué haces aquí solo? | serio | Prólogo · Gratrock |
| `p0_gr_04.mp3` | Ahora mismo no puedes hacer nada aquí. | contenido, mirando la vía | Prólogo · Gratrock |
| `p0_gr_06.mp3` | Escúchame. Vente conmigo. Te prometo que vamos a encontrarlos. | firme, tranquilizador | Prólogo · Gratrock |
| `p0_fin_02.mp3` | Sí, Alex. Seguro. | tras una pausa | Prólogo · Final |

## Salex — `assets/audio/voices/salex/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `m1_call_01.mp3` | ¿Qué pasa? | somnoliento | M1 · Llamada |
| `m1_call_03.mp3` | Hombre, estaba durmiendo. | molesto | M1 · Llamada |
| `m1_call_05.mp3` | Cada vez que me dices eso acabo teniendo problemas. | sarcástico | M1 · Llamada |
| `m1_wake_01.mp3` | Me cago en la puta, qué manera de empezar el día. | resignado | M1 · Despertar |
| `m1_gym_02.mp3` | Dame un par de semanas más trabajando contigo y seguramente. | sarcástico | M1 · Gimnasio |
| `m1_gym_04.mp3` | ¿El notas ese que se cree empresario? | despectivo | M1 · Gimnasio |
| `m1_gym_06.mp3` | ¿Y qué quieres que haga yo? | neutral | M1 · Gimnasio |
| `m1_gym_08.mp3` | Vale. Pero después no me vengas con que me he pasado. | advertencia | M1 · Gimnasio |
| `m1_potri_02.mp3` | ¿Dónde está lo de Gratrock? | seco | M1 · El Paki |
| `m1_potri_04.mp3` | ¿Qué tal estás, Potri? | desganado | M1 · El Paki |
| `m1_potri_06.mp3` | Perfecto. ¿Dónde está lo de Gratrock? | cortante | M1 · El Paki |
| `m1_potri_08.mp3` | ¿Qué coño has hecho? | enfadado | M1 · El Paki |
| `m1_potri_10.mp3` | No me vaciles. | amenazante | M1 · El Paki |
| `m1_potri_13.mp3` | ¿Ahora te ha vuelto la memoria? | burlón | M1 · Potri derrotado |
| `m1_potri_15.mp3` | Pues haber empezado por ahí. | seco | M1 · Potri derrotado |
| `m1_potri_17.mp3` | Bueno. Pues ya está. | pausa incómoda | M1 · Potri derrotado |
| `m1_rep_01.mp3` | Ha sido Gollais. Por lo visto está por la estación. | neutral | M1 · Informe |
| `m1_rep_03.mp3` | ¿Y entonces para qué me mandas a buscar al Potri? | incrédulo | M1 · Informe |
| `m1_rep_05.mp3` | Tú eres increíble, de verdad. | exasperado | M1 · Informe |
| `m2_call_02.mp3` | Déjame adivinar. Tengo que ir yo. | sarcástico | M2 · Llamada |
| `m2_call_04.mp3` | Me estoy planteando seriamente hacerme autónomo. | sarcástico | M2 · Llamada |
| `m2_road_01.mp3` | Hace tiempo que no pasaba por aquí. | nostálgico | M2 · Camino 1 |
| `m2_road_02.mp3` | Antes me quejaba de que llegara tarde el tren. Ahora ya ni llega. | amargo | M2 · Camino 2 |
| `m2_z_01.mp3` | Ah, perfecto. Lo que me faltaba. | resignado | M2 · Infectados |
| `m2_gol_02.mp3` | Cuánto tiempo, Gollais. | frío | M2 · Encuentro |
| `m2_gol_04.mp3` | Y tú sigues siendo igual de gilipollas. Hay cosas que no cambian. | seco | M2 · Encuentro |
| `m2_gol_06.mp3` | Me da igual. Dame las cajas y me voy. | impaciente | M2 · Encuentro |
| `m2_gol_08.mp3` | Última vez que te lo digo. | amenazante | M2 · Encuentro |
| `m2_ts_01.mp3` | Hablas demasiado, hermano. | agitado | M2 · Pullas de Salex (pelea) |
| `m2_ts_02.mp3` | Te tenía ganas desde hace tiempo. | rabioso | M2 · Pullas de Salex (pelea) |
| `m2_ts_03.mp3` | ¿No eras tan bueno? | burlón | M2 · Pullas de Salex (pelea) |
| `m2_box_02.mp3` | ¿Qué? | confuso | M2 · La caja |
| `m2_rev_01.mp3` | ¿De dónde has sacado esto? | conmocionado | M2 · Revelación |
| `m2_rev_03.mp3` | ¿Qué coño sabe Gratrock de mi familia? | furioso | M2 · Revelación |
| `m2_ans_02.mp3` | … Sí. Ahora voy. | contenido | M2 · Contestar a Gratrock |
| `m2_ign_01.mp3` | Ahora no, Gratrock. Ahora no. | tenso | M2 · Ignorar a Gratrock |
| `m2_out_01.mp3` | Esto no se queda así. | decidido | M2 · Final |
| `walk_01.mp3` | Cómo está el barrio, madre mía. | irónico, para sí mismo | Comentario espontáneo · walk |
| `walk_02.mp3` | Aquí antes había un Mercadona. | irónico, para sí mismo | Comentario espontáneo · walk |
| `walk_03.mp3` | Qué tranquilidad. Sospechoso. | irónico, para sí mismo | Comentario espontáneo · walk |
| `walk_04.mp3` | Un día de estos me voy a Castelldefels. | irónico, para sí mismo | Comentario espontáneo · walk |
| `walk_05.mp3` | Echo de menos el aire acondicionado. | irónico, para sí mismo | Comentario espontáneo · walk |
| `tired_01.mp3` | Hostia… Dame un segundo. | jadeando | Comentario espontáneo · tired |
| `tired_02.mp3` | Tengo que volver a hacer cardio. | jadeando | Comentario espontáneo · tired |
| `tired_03.mp3` | Estoy reventado. | jadeando | Comentario espontáneo · tired |
| `zombie_01.mp3` | No, hombre, vosotros también no. | hastiado | Comentario espontáneo · zombie |
| `zombie_02.mp3` | ¿Pero de dónde sale tanta gente? | hastiado | Comentario espontáneo · zombie |
| `zombie_03.mp3` | Otro que quiere conversación. | hastiado | Comentario espontáneo · zombie |
| `afterFight_01.mp3` | ¿Ya está? | seco | Comentario espontáneo · afterFight |
| `afterFight_02.mp3` | Pues nada, seguimos. | seco | Comentario espontáneo · afterFight |
| `afterFight_03.mp3` | Qué necesidad había. | seco | Comentario espontáneo · afterFight |
| `afterFight_04.mp3` | Otro día normal en Gavà. | seco | Comentario espontáneo · afterFight |
| `rain_01.mp3` | Perfecto. Ahora también llueve. | resignado | Comentario espontáneo · rain |
| `rain_02.mp3` | Y yo sin chaqueta. | resignado | Comentario espontáneo · rain |
| `home_01.mp3` | Por fin. | aliviado | Comentario espontáneo · home |
| `home_02.mp3` | Mañana no cojo el teléfono. | aliviado | Comentario espontáneo · home |

## Gratrock — `assets/audio/voices/gratrock/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `m1_call_02.mp3` | Buenos días, campeón. ¿Te pillo ocupado? | irónico | M1 · Llamada |
| `m1_call_04.mp3` | Pues ya no. Pásate por el gimnasio, que tengo una cosita para ti. | tranquilo | M1 · Llamada |
| `m1_call_06.mp3` | Y cada vez que acabas teniendo problemas, cobras. Venga, espabila. | paternal | M1 · Llamada |
| `m1_gym_01.mp3` | ¡Hombre! El mismísimo Alex Carpio. Pensaba que te habías muerto. | burlón | M1 · Gimnasio |
| `m1_gym_03.mp3` | Escucha. ¿Te acuerdas del Potri? | serio | M1 · Gimnasio |
| `m1_gym_05.mp3` | Ese mismo. Tenía que traerme una mercancía ayer y ahora resulta que no sabe nada. | molesto | M1 · Gimnasio |
| `m1_gym_07.mp3` | Está en el Paki de la esquina. Ve a buscarlo y déjaselo claro. | frío | M1 · Gimnasio |
| `m1_gym_09.mp3` | Confío en tu diplomacia. | sonriente | M1 · Gimnasio |
| `m1_rep_02.mp3` | Ya me lo imaginaba. | tranquilo | M1 · Informe |
| `m1_rep_04.mp3` | Porque quería asegurarme. | frío | M1 · Informe |
| `m2_call_01.mp3` | Salex, tenemos que solucionar lo de Gollais. | serio | M2 · Llamada |
| `m2_call_03.mp3` | Cada día estás más listo. | irónico | M2 · Llamada |
| `m2_call_05.mp3` | Ve a la estación. Y esta vez tráeme algo más que una conversación. | firme | M2 · Llamada |
| `m2_ans_01.mp3` | ¿Ya lo tienes, campeón? | tranquilo | M2 · Contestar a Gratrock |
| `m2_ans_03.mp3` | Así me gusta. Sin hacer preguntas. | satisfecho | M2 · Contestar a Gratrock |
| `gr_idle_01.mp3` | ¿Qué haces aquí parado? El dinero no se gana mirando. | burlón | Gratrock en exploración (base) |
| `gr_idle_02.mp3` | Si entrenas un poco no te vendrá mal, campeón. | paternal | Gratrock en exploración (base) |
| `gr_idle_03.mp3` | Buen trabajo con lo de Gollais. Así se hace. | satisfecho | Gratrock (confía) |
| `gr_idle_04.mp3` | Te noto raro, Salex. ¿Hay algo que me quieras contar? | suspicaz | Gratrock (desconfía) |

## Potri — `assets/audio/voices/potri/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `m1_potri_01.mp3` | ¡Hombre, Salex! ¿Qué pasa, máquina? | eufórico | M1 · El Paki |
| `m1_potri_03.mp3` | Hostia, tío, directamente al grano. ¿No me vas a preguntar qué tal estoy? | ofendido | M1 · El Paki |
| `m1_potri_05.mp3` | Pues mira, últimamente… | animado | M1 · El Paki |
| `m1_potri_07.mp3` | A ver, ha habido una pequeña complicación logística. | nervioso | M1 · El Paki |
| `m1_potri_09.mp3` | Yo nada. Pregúntale a Gollais. | evasivo | M1 · El Paki |
| `m1_potri_11.mp3` | ¿Y si te estoy vacilando qué? | chulo | M1 · El Paki |
| `m1_potri_12.mp3` | ¡Vale, vale, vale! ¡Para un momento, animal! | asustado | M1 · Potri derrotado |
| `m1_potri_14.mp3` | Gollais se llevó todo. Está por la estación. Te lo juro. | suplicante | M1 · Potri derrotado |
| `m1_potri_16.mp3` | ¡Pero si te lo he dicho al principio, desgraciado! | indignado | M1 · Potri derrotado |

## Dependiente — `assets/audio/voices/dependiente/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `m1_dep_01.mp3` | ¡Fuera, fuera! ¡Que me vais a romper toda la tienda! | alarmado | M1 · Dependiente |
| `dep_hi_01.mp3` | Hola, hola. ¿Qué te pongo? | amable | Dependiente · saludo |
| `dep_hi_02.mp3` | Hoy hay bocadillos. Mañana, quién sabe. | amable | Dependiente · saludo |
| `dep_bye_01.mp3` | Venga, cuídate, ¿eh? | amable | Dependiente · despedida |

## Gollais — `assets/audio/voices/gollais/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `m2_gol_01.mp3` | Mira quién ha venido. El empleado del mes. | burlón | M2 · Voz de Gollais |
| `m2_gol_03.mp3` | Seis años de apocalipsis y sigues haciendo recados para el mismo tío. | despectivo | M2 · Encuentro |
| `m2_gol_05.mp3` | ¿Te ha contado Gratrock qué hay dentro de esas cajas? | insinuante | M2 · Encuentro |
| `m2_gol_07.mp3` | Claro que te da igual. Nunca preguntas nada. | provocador | M2 · Encuentro |
| `m2_gol_09.mp3` | Venga, campeón. Vamos a ver si todavía te acuerdas de lo que aprendiste en el gimnasio. | desafiante | M2 · Encuentro |
| `m2_tg_01.mp3` | ¡Venga, Salex, que te estás oxidando! | burlón | M2 · Pullas de Gollais (pelea) |
| `m2_tg_02.mp3` | ¡Antes eras bastante mejor! | burlón | M2 · Pullas de Gollais (pelea) |
| `m2_tg_03.mp3` | ¿También te paga por hacer el ridículo? | provocador | M2 · Pullas de Gollais (pelea) |
| `m2_box_01.mp3` | Abre la caja, Alex. | agotado | M2 · La caja |
| `m2_box_03.mp3` | Que abras la puta caja. | serio | M2 · La caja |
| `m2_rev_02.mp3` | Eso se lo preguntas a tu jefe. | serio | M2 · Revelación |
| `m2_rev_04.mp3` | Bastante más que tú. | grave | M2 · Revelación |
| `m2_lis_01.mp3` | El convoy no se perdió, Alex. Lo pararon antes de Castelldefels. | confidencial | M2 · Escuchar a Gollais |
| `m2_lis_02.mp3` | Si quieres saber quién, búscame en Can Tintorer. Solo. | serio | M2 · Escuchar a Gollais |

## Vecinos (civiles) — `assets/audio/voices/civilians/`

| Archivo | Frase | Emoción | Contexto |
|---|---|---|---|
| `hit_01.mp3` | ¿Pero tú de qué vas, chaval? | indignado | Vecinos · hit |
| `hit_02.mp3` | ¡Eh, eh, eh! ¿Qué haces? | indignado | Vecinos · hit |
| `hit_03.mp3` | Pero si yo estaba aquí tranquilo. | indignado | Vecinos · hit |
| `hit_04.mp3` | Tú estás fatal de la cabeza, hermano. | indignado | Vecinos · hit |
| `hitAgain_01.mp3` | ¿Otra vez? ¿En serio? | furioso | Vecinos · hitAgain |
| `hitAgain_02.mp3` | Te la estás ganando, ¿eh? | furioso | Vecinos · hitAgain |
| `hitAgain_03.mp3` | A la próxima no lo cuento. | furioso | Vecinos · hitAgain |
| `angry_01.mp3` | ¡Ven aquí, que te vas a enterar! | amenazante | Vecinos · angry |
| `angry_02.mp3` | ¿Quieres pelea? ¡Pues toma pelea! | amenazante | Vecinos · angry |
| `angry_03.mp3` | Te voy a quitar la tontería a hostias. | amenazante | Vecinos · angry |
| `flee_01.mp3` | Yo de aquí me voy. | asustado | Vecinos · flee |
| `flee_02.mp3` | ¡Que alguien llame a quien sea! | asustado | Vecinos · flee |
| `flee_03.mp3` | Paso, paso, paso… | asustado | Vecinos · flee |
| `help_01.mp3` | ¡Ayuda! ¡Que me pega este! | pidiendo ayuda a gritos | Vecinos · help |
| `help_02.mp3` | ¡Chavales, venid, que se está liando! | pidiendo ayuda a gritos | Vecinos · help |
| `defend_01.mp3` | ¡Eh, déjalo en paz! | protector | Vecinos · defend |
| `defend_02.mp3` | ¿Te metes con mi colega? Error. | protector | Vecinos · defend |
| `watch_01.mp3` | Otra vez el Salex liándola. | espectador, animado | Vecinos · watch |
| `watch_02.mp3` | ¡Dale, dale! | espectador, animado | Vecinos · watch |
| `watch_03.mp3` | Uy, esa ha dolido. | espectador, animado | Vecinos · watch |
| `watch_04.mp3` | Ni con el apocalipsis se puede estar tranquilo. | espectador, animado | Vecinos · watch |
| `watch_05.mp3` | Diez euros al del chándal. | espectador, animado | Vecinos · watch |
| `watch_06.mp3` | Madre mía, qué hostia. | espectador, animado | Vecinos · watch |
| `noise_01.mp3` | ¡Dejad de hacer ruido, que van a venir los bichos! | susurro enfadado | Vecinos · noise |
| `noise_02.mp3` | ¡Callaos ya, coño! | susurro enfadado | Vecinos · noise |
| `zombie_01.mp3` | ¡Bichos! ¡Corred! | pánico | Vecinos · zombie |
| `zombie_02.mp3` | ¡Que vienen, que vienen! | pánico | Vecinos · zombie |
| `zombie_03.mp3` | ¡Cerrad la persiana! | pánico | Vecinos · zombie |
| `idle_01.mp3` | Antes estaba mejor Gavà, ¿eh? | charla de barrio | Vecinos · idle |
| `idle_02.mp3` | ¿Habéis visto al Potri por aquí? | charla de barrio | Vecinos · idle |
| `idle_03.mp3` | El generador del bar hace un ruido que no veas. | charla de barrio | Vecinos · idle |
| `idle_04.mp3` | Mañana dicen que llega agua al mercado. | charla de barrio | Vecinos · idle |
| `idle_05.mp3` | Yo al Barnasud no vuelvo ni loco. | charla de barrio | Vecinos · idle |
| `idle_06.mp3` | Esto antes era todo terrazas, ¿eh? | charla de barrio | Vecinos · idle |
| `greet_01.mp3` | ¿Qué pasa, Salex? | saludo | Vecinos · greet |
| `greet_02.mp3` | Ey, campeón. | saludo | Vecinos · greet |
| `greet_03.mp3` | Buenas, chaval. | saludo | Vecinos · greet |
| `greet_04.mp3` | Salex, ¿todo bien? | saludo | Vecinos · greet |
| `fear_01.mp3` | Ese es el que trabaja para Gratrock… | en voz baja, con miedo | Vecinos · fear |
| `fear_02.mp3` | No le mires, no le mires. | en voz baja, con miedo | Vecinos · fear |
| `recovered_01.mp3` | Ay, mi cabeza… | aturdido | Vecinos · recovered |
| `recovered_02.mp3` | Me cago en… ¿qué ha pasado? | aturdido | Vecinos · recovered |
| `panicLines_01.mp3` | ¡Mi hija está en el cole! | pánico | Vecinos · panicLines |
| `panicLines_02.mp3` | ¡No hay cobertura! | pánico | Vecinos · panicLines |
| `panicLines_03.mp3` | ¿Dónde está la ambulancia? | pánico | Vecinos · panicLines |
| `panicLines_04.mp3` | ¡Ha caído en las casas de Joan Carles! | pánico | Vecinos · panicLines |
| `panicLines_05.mp3` | ¡Dios mío, Dios mío! | pánico | Vecinos · panicLines |
| `panicLines_06.mp3` | ¡Paco! ¡Paco, contesta! | pánico | Vecinos · panicLines |
| `morning_01.mp3` | Bon dia. | cotidiano, tranquilo | Vecinos · morning |
| `morning_02.mp3` | Un cortado, cuando puedas. | cotidiano, tranquilo | Vecinos · morning |
| `morning_03.mp3` | ¿Has visto el partido de ayer? | cotidiano, tranquilo | Vecinos · morning |
| `morning_04.mp3` | Qué frío hace hoy, ¿eh? | cotidiano, tranquilo | Vecinos · morning |
| `morning_05.mp3` | Corre, que pierdes el bus. | cotidiano, tranquilo | Vecinos · morning |
| `morning_06.mp3` | Hoy hay mercado en la plaza. | cotidiano, tranquilo | Vecinos · morning |
| `phoneNews_01.mp3` | ¿Has visto lo de los hospitales? | preocupado, comentando | Vecinos · phoneNews |
| `phoneNews_02.mp3` | Dicen que en Bellvitge ha pasado algo raro. | preocupado, comentando | Vecinos · phoneNews |
| `phoneNews_03.mp3` | Mi cuñada es enfermera y no le dejan salir. | preocupado, comentando | Vecinos · phoneNews |
| `skyLook_01.mp3` | ¿Pero qué coño es eso? | incrédulo, mirando al cielo | Vecinos · skyLook |
| `skyLook_02.mp3` | ¡Mira el avión! | incrédulo, mirando al cielo | Vecinos · skyLook |
| `skyLook_03.mp3` | ¡Va muy bajo! | incrédulo, mirando al cielo | Vecinos · skyLook |
| `skyLook_04.mp3` | ¡Que se cae, que se cae! | incrédulo, mirando al cielo | Vecinos · skyLook |

