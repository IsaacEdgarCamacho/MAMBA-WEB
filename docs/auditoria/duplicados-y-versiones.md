# Coincidencias, duplicados textuales y posibles versiones

## Regla

No se deduplicó ni fusionó ningún bloque. Un encabezado repetido, texto idéntico o acorde inicial coincidente no prueba identidad. Todos los miembros mantienen referencia individual al archivo y posición.

- Encabezados repetidos con clave de comparación temporal (minúsculas, sin diacríticos/puntuación): **220 grupos / 593 apariciones**.
- Grupos con cuerpos completos diferentes: **100**; son candidatos para revisar, no versiones confirmadas.
- Grupos con grafías distintas del primer acorde candidato: **29**; no se interpreta el acorde como tonalidad confirmada.
- Coincidencias exactas de texto completo: **159 grupos / 353 apariciones**. Cada aparición sigue independiente.
- El XLSX informa 482 apariciones de encabezado repetido bajo su propia heurística.

Los detalles de todos los miembros, huellas y referencias están en [coincidencias-candidatas.jsonl](./coincidencias-candidatas.jsonl). No se infiere equivalencia musical por título o similitud de letra.

## Coincidencias de encabezado

| Encabezados originales agrupados | Apariciones | Textos completos distintos | Primeros acordes candidatos distintos | Referencias (máx. 6) |
| --- | --- | --- | --- | --- |
| 0 | 2 | 2 | B-, E- | BANDI2 - FINAL.html::009, NORTEO.html::008 |
| 01 - | 2 | 1 | A- | SAFARIS.html::011, SON MASTER FINAL.html::006 |
| 011 | 3 | 3 | A-, B- | Cumbia bailable.html::016, NORTEO.html::009, SAGRADO - LAGRIMAS - ECLIPSE.html::008 |
| 015 | 2 | 2 | C-, G- | NORTEO.html::012, SAGRADO - LAGRIMAS - ECLIPSE.html::012 |
| 015 - Safaris - Señor fiscal | 2 | 1 | G- | SAFARIS.html::004, SAFARIS.html::015 |
| 016 - CORALI - PROMETI NO ENAMORARME | 2 | 1 | D- | CORALI_.html::004, TANDA 3.html::007 |
| 016 - GENIOS- TOMADOR | 2 | 1 | B- | SAFARIS.html::006, SAFARIS.html::014 |
| 02 / 02 - | 5 | 4 | A-, G | BANDI2 - FINAL.html::003, Cumbia bailable.html::004, FEMENINO.html::006, Mix SALAY.html::003, SAFARIS.html::012 |
| 02 - Eclipse - Cholita marina | 2 | 1 | G- | Copia de ZAPATEOS.html::002, ZAPATEOS.html::004 |
| 025 - ENLACE - No me vuelvo a enamorar | 2 | 1 | A- | AMADEUS.html::007, ENLACE  FINAL.html::003 |
| 03 / 03 - | 5 | 5 | B-, F#-, G- | BANDI2 - FINAL.html::006, Cumbia bailable.html::005, Mix SALAY.html::004, SAFARIS.html::013, Yoga  FINAL.html::003 |
| 031 - ENLACE - Te sueño | 2 | 1 | G- | AMADEUS.html::008, ENLACE  FINAL.html::008 |
| 04 / 04 - | 5 | 5 | B-, D-, G#-, SI | BANDI2 - FINAL.html::007, Cumbia bailable.html::006, LASER FINAL.html::006, Mix SALAY.html::005, Yoga  FINAL.html::006 |
| 04 - Lasser - El macho | 3 | 1 | A- | Copia de ZAPATEOS.html::004, SACAR_1.html::008, ZAPATEOS.html::010 |
| 04 - MAROYU - Maldito Licor | 2 | 1 | D- | Maroyu  1.html::005, TANDA 2.html::023 |
| 05 / 05 - | 4 | 4 | A-, D-, E- | BANDI2 - FINAL.html::008, CACHACAS.html::008, Mix SALAY.html::006, Yoga  FINAL.html::007 |
| 05 - RUSSKAYA - Prueba de amor | 2 | 2 | G- | ANGORA.html::004, RUSKAYA_.html::003 |
| 06 / 06 - | 2 | 2 | D- | Cumbia bailable.html::009, Mix SALAY.html::007 |
| 07 | 3 | 3 | D#-, D- | BANDI2 - FINAL.html::010, Cumbia bailable.html::010, Cumbia bailable.html::011 |
| 07 - MAROYU - Por Ella 2 | 2 | 1 | A- | Maroyu  1.html::008, TANDA 2.html::026 |
| 08 | 4 | 4 | A-, B-, E- | BANDI2 - FINAL.html::011, Cumbia bailable.html::012, NORTEO.html::006, VILLERAS BOLIVIANAS.html::011 |
| 09 - BRONCO - | 2 | 2 | C-, E- | BRONCO final.html::002, BRONCO final.html::003 |
| 09 - MAROYU - Me he Enamorado | 2 | 1 | C- | Maroyu  1.html::004, TANDA 2.html::022 |
| 15 - CORALI - busco Una ChiCA | 2 | 1 | A- | CORALI_.html::003, TANDA 3.html::006 |
| 61 RONISH - AMIGOS TRAIGAN CERVEZA | 2 | 1 | D#- | RONISH_.html::009, TANDA 4.html::014 |
| 62 RONISH - SI TU ME HUBIERAS DICHO | 2 | 1 | G#- | RONISH_.html::006, TANDA 4.html::011 |
| 7 lunas / 7 LUNAS | 6 | 3 | A- | 7 LUNAS_.html::001, 7 LUNAS_.html::003, CUMBIA ARGENTINA.html::010, CUMBIA ARGENTINA.html::011, INGLES.html::017, INGLES.html::018 |
| AGOSTINI | 2 | 1 |  | AGOSTINI.html::001, AGOSTINI.html::002 |
| AGUILAS / Águilas - | 2 | 2 | G- | TANDA 2.html::013, TANDA 2.html::019 |
| Águilas de América - Aquí Estoy | 2 | 1 | G | AGUILAS.html::006, TANDA 2.html::018 |
| Águilas de América - El mundo da vueltas | 2 | 1 | A- | AGUILAS.html::004, TANDA 2.html::016 |
| Águilas de América - Escúchame | 2 | 1 | A- | AGUILAS.html::005, TANDA 2.html::017 |
| Aguilas de america - mal pensada | 2 | 1 | G- | AGUILAS.html::002, TANDA 2.html::014 |
| Águilas de América - No me Olvides | 2 | 1 | G- | AGUILAS.html::003, TANDA 2.html::015 |
| ALMENDRADO | 2 | 1 |  | ALMENDRADO.html::001, ALMENDRADO.html::002 |
| AMADEUS - Llore por ti | 4 | 2 | A- | AMADEUS.html::005, PURPURA AMADEUS.html::004, SABOR SABOR final.html::004, TANDA 4.html::019 |
| Amadeus - Muchacha | 3 | 2 | F- | AMADEUS.html::003, PURPURA AMADEUS.html::003, TANDA 4.html::017 |
| Amadeus - Susana | 3 | 2 | D- | AMADEUS.html::002, PURPURA AMADEUS.html::002, TANDA 4.html::018 |
| Amor de contrabando | 3 | 1 | G#- | ECLIPSE.html::005, nueva tanda.html::010, TANDA 5.html::015 |
| Angela / Angela - | 2 | 2 | F#- | FEMENINO.html::002, FEMENINO.html::003 |
| ANGORA / ANGORA - | 9 | 9 | A, D#- | ANGORA.html::001, ANGORA_1.html::001, ANGORA_1.html::002, ANGORA_1.html::003, ANGORA_1.html::004, ANGORA_1.html::005 |
| AÑORANZA | 2 | 1 | E- | BRHOTHER.html::008, CACHACAS.html::023 |
| Antonio Rios - Como sufro | 2 | 1 | E- | LENTOS.html::006, TANDA 1.html::020 |
| Arbolito | 2 | 1 | B- | NECTAR.html::011, TANDAS.html::021 |
| ARGENTINO NORTEÑO | 2 | 1 |  | CUMBIA ARGENTINA.html::021, INGLES.html::028 |
| ASIRIS - | 3 | 3 | C-, D- | MIX ASIIRIS.html::002, MIX ASIIRIS.html::004, MIX ASIIRIS.html::005 |
| AVANCE / AVANCE - | 2 | 2 | B- | TANDA 2.html::011, TANDA 2.html::012 |
| Avance - Tomando Cerveza | 2 | 1 | B- | LASER_.html::006, TANDA 2.html::006 |
| BANDA XXI | 3 | 1 |  | CUMBIA ARGENTINA.html::013, GUITARRA.html::003, INGLES.html::020 |
| BRONCO | 3 | 2 |  | BRONCO final.html::001, CUMBIA ARGENTINA.html::020, INGLES.html::027 |
| Bronco - Que Te Han Visto Llorar / Bronco Que te han visto llorar | 3 | 2 | A-, Am | BALADAS.html::006, CUMBIA ARGENTINA.html::007, INGLES.html::014 |
| Bryndis - Te He Prometido | 2 | 2 | E- | BRINDIS FINAL.html::002, TANDA 1.html::010 |
| BYBYS | 2 | 1 |  | BYBYS.html::001, BYBYS.html::002 |
| CACHACAS / Cachacas | 5 | 3 | A, LA | BRHOTHER.html::001, CACHACAS.html::001, CACHACAS_1.html::001, TANDA 1.html::002, TECLADO.html::003 |
| Carrito carbonero | 2 | 1 | C | CUECAS.html::005, poly.html::003 |
| CHICHA | 3 | 2 |  | CHICHA PERUANA.html::001, CUMBIA ARGENTINA.html::008, INGLES.html::015 |
| CLIMAX | 2 | 1 |  | CLIMAX - FINAL.html::001, TANDAS.html::029 |
| CLIMAX - IBERIA | 2 | 1 |  | CUMBIA ARGENTINA.html::024, INGLES.html::031 |
| CLIMAX - Jamás Te Podré Olvidar | 2 | 1 | G- | CLIMAX - FINAL.html::006, TANDAS.html::034 |
| CLIMAX - SIEMPRE TE AMARE | 2 | 1 | A- | CLIMAX - FINAL.html::005, TANDAS.html::033 |
| CLIMAX - TRAICIONERA | 2 | 1 | E- | CLIMAX - FINAL.html::004, TANDAS.html::032 |
| CLIMAX - VASO DE CERVEZA | 2 | 1 | F#- | CLIMAX - FINAL.html::003, TANDAS.html::031 |
| Colibri - SOBREVIVIRÉ | 3 | 3 | D- | CORALI FINAL.html::021, CORALI_.html::005, TANDA 3.html::008 |
| COMPACTO | 2 | 1 |  | CUMBIA ARGENTINA.html::017, INGLES.html::024 |
| CONEXION | 2 | 1 |  | CUMBIA ARGENTINA.html::018, INGLES.html::025 |
| CONOCI UNA LINDA MUCHACHA | 3 | 2 | A- | KORIS FINAL.html::006, KORIS_.html::005, TANDA 1.html::014 |
| CORALI / Corali / Coralí - / CORALI - | 11 | 6 | E-, F#-, F-, G- | CORALI  chicha.html::001, CORALI FINAL.html::001, CORALI FINAL.html::010, CORALI FINAL.html::014, CORALI FINAL.html::015, CORALI FINAL.html::020 |
| CORALI - busco Una ChiCA | 2 | 2 | A- | CORALI FINAL.html::004, TANDAS.html::008 |
| CORALI - Cenizas de amor | 2 | 1 | B- | CORALI FINAL.html::005, TANDAS.html::043 |
| Corali Descarada | 2 | 2 | G- | CORALI  chicha.html::006, CORALI FINAL.html::016 |
| CORALI - ENAMORADA DE MI | 2 | 2 | A- | CORALI_.html::006, TANDA 3.html::009 |
| CORALI - Fuiste mía | 2 | 2 | B- | CORALI  chicha.html::005, CORALI FINAL.html::012 |
| CORALI - Hasta el final | 2 | 1 | G- | CORALI FINAL.html::009, TANDAS.html::048 |
| Coralí - La culpable | 4 | 2 | G | CORALI FINAL.html::013, CORALI_.html::012, TANDA 3.html::003, TANDAS.html::042 |
| CORALI - NO VALES NADA | 2 | 2 | C- | CORALI  chicha.html::010, CORALI FINAL.html::008 |
| Corali Pase Lo Que Pase / Corali - Pase Lo Que Pase | 2 | 2 | F#- | CORALI  chicha.html::003, TANDAS.html::045 |
| CORALI - PROMETI NO ENAMORARME | 2 | 2 | D- | CORALI FINAL.html::003, TANDAS.html::006 |
| CORALI - Quince días | 2 | 2 | E- | CORALI  chicha.html::009, CORALI FINAL.html::018 |
| Corali - Una Carta de Amor | 4 | 2 | G- | CORALI FINAL.html::007, CORALI_.html::002, TANDA 3.html::005, TANDAS.html::046 |
| CORALI - URGENTE OTRO AMOR | 2 | 2 | D- | CORALI  chicha.html::007, CORALI FINAL.html::017 |
| Coralí Vuela Mariposa / CORALI - Vuela Mariposa | 2 | 2 | G- | CORALI  chicha.html::011, CORALI FINAL.html::019 |
| CUARTETO | 3 | 1 |  | CUMBIA ARGENTINA.html::027, GUITARRA.html::008, INGLES.html::034 |
| CUARTETOS Y SIMILARES | 3 | 1 |  | CUMBIA ARGENTINA.html::028, GUITARRA.html::009, INGLES.html::035 |
| Dejenme Solo / DEJENME SOLO | 2 | 2 | G+ | CUMBIA ARGENTINA.html::006, CUMBIA LENTA.html::010 |
| DELIRIOS / Delirios / Delirios - | 8 | 7 | C-, F#-, F-, G#- | DELIRIOS.html::001, DELIRIOS.html::003, DELIRIOS.html::006, DELIRIOS.html::007, DELIRIOS.html::008, DELIRIOS.html::009 |
| Delirios - Con un Vaso de Cerveza | 2 | 1 | C- | DELIRIOS_.html::004, DELIRIOS_.html::015 |
| Delirios - Corazoncito | 2 | 1 | F#- | DELIRIOS.html::016, DELIRIOS_.html::006 |
| Delirios - Me rio de Ti | 2 | 1 | E- | DELIRIOS.html::015, DELIRIOS_.html::009 |
| Delirios - Nunca Pensé Amarte Tanto | 2 | 1 | F#- | DELIRIOS_.html::005, DELIRIOS_.html::014 |
| Delirios Pórtate Bonito | 2 | 1 | B- | DELIRIOS.html::017, DELIRIOS_.html::011 |
| DISCO / DISCO - | 3 | 3 | D- | ECLIPSE_1.html::003, ECLIPSE_1.html::004, IBERIA final.html::011 |
| ECLIPSE / ECLIPSE - | 4 | 3 | A | ECLIPSE.html::001, ECLIPSE.html::009, ECLIPSE_1.html::001, TANDA 5.html::012 |
| Eclipse - Mix Villeras 1 | 3 | 1 | E- | ECLIPSE.html::004, nueva tanda.html::004, TANDA 5.html::004 |
| ECLIPSE - NOELIA- | 3 | 1 | F- | ECLIPSE.html::008, nueva tanda.html::012, TANDA 5.html::017 |
| ECLISMA - / ECLISMA | 15 | 14 | A, A#-, A-, C, D#-, E-, F#-, F-, G#-, G- | ECLISMA.html::005, ECLISMA.html::006, ECLISMA.html::007, ECLISMA.html::008, ECLISMA.html::009, ECLISMA.html::010 |
| ECLISMA - CHOFERCITO | 2 | 2 | F#- | TANDA 5.html::009, TANDAS.html::011 |
| ECLISMA - MIL AÑOS | 2 | 2 | A- | TANDA 5.html::007, TANDAS.html::017 |
| ECLISMA - PEDAZO DE LUNA | 2 | 2 | F- | TANDA 5.html::011, TANDAS.html::015 |
| ECLISMA - POR QUE TE EXTRAÑO | 3 | 3 | C#- | nueva tanda.html::016, TANDA 5.html::010, TANDAS.html::018 |
| ECLISMA - PROVINCIANO | 2 | 2 | D#- | TANDA 5.html::008, TANDAS.html::012 |
| ECLISMA - SOLA | 2 | 2 | F#- | TANDA 5.html::006, TANDAS.html::013 |
| ECLISMA - TE SIGO AMANDO | 3 | 2 | G- | nueva tanda.html::005, TANDA 5.html::005, TANDAS.html::010 |
| ECLISMA - TE VAS Y NO VOLVERAS - TU RECUERDO | 4 | 2 | F- | ECLISMA.html::003, nueva tanda.html::003, TANDA 5.html::003, TANDAS.html::003 |
| ECLISMA - VOLVERE POR TI | 2 | 1 | F#- | ECLISMA.html::004, nueva tanda.html::015 |
| EDSON MORALES / Edson Morales - | 2 | 2 |  | EDSON MORALES.html::001, EDSON MORALES.html::003 |
| Edson Morales - Corta venas | 2 | 2 | B- | EDSON MORALES.html::002, EMMERSON.html::008 |
| Eh Guacho / Eh Guacho - | 2 | 2 |  | Cumbia Villera_.html::005, Cumbia Villera_.html::007 |
| El anillito - | 3 | 1 | A- | ECLIPSE.html::007, nueva tanda.html::011, TANDA 5.html::016 |
| Ella vive con otro amor | 3 | 1 | G- | ECLIPSE.html::003, nueva tanda.html::009, TANDA 5.html::014 |
| Emerson - Tu cariño me hace falta | 2 | 1 | A- | EMMERSON.html::005, TANDA 3.html::019 |
| EMMERSON / EMMERSON - | 3 | 2 | G#- | EMMERSON.html::001, EMMERSON.html::007, TANDA 3.html::015 |
| EMMERSON - Ámame, Quiéreme | 2 | 1 | G- | EMMERSON.html::006, TANDA 3.html::018 |
| ENLACE - Luna amiga | 3 | 1 | D- | AMADEUS.html::004, ENLACE  FINAL.html::007, TANDA 4.html::016 |
| ENLACE - Si me quieres | 3 | 1 | C- | AMADEUS.html::006, ENLACE  FINAL.html::006, TANDA 4.html::020 |
| ENSAYO | 2 | 1 |  | AMADEUS.html::001, PURPURA AMADEUS.html::001 |
| FOLCLORE BOLIVIANO | 3 | 1 |  | CUMBIA ARGENTINA.html::023, GUITARRA.html::006, INGLES.html::030 |
| GRACIAS POR TU ADIOS | 2 | 1 | A- | BRHOTHER.html::007, CACHACAS.html::022 |
| HAY CHICQUITA ORGULLOSA C- | 2 | 1 |  | CORALI_.html::018, TANDA 4.html::007 |
| IBERIA / IBERIA - | 3 | 2 | E- | IBERIA final.html::001, IBERIA final.html::014, IBERIA_.html::001 |
| IBERIA - Chica vacilona | 2 | 2 | B- | IBERIA final.html::003, TANDAS.html::005 |
| Iberia - Hay cervecita | 2 | 1 | D- | IBERIA final.html::008, IBERIA_.html::004 |
| IBERIA - MI PECADO | 2 | 1 | C- | IBERIA final.html::010, IBERIA_.html::007 |
| IBERIA - QUERIDA (PROMESAS) | 2 | 1 | G- | IBERIA final.html::007, IBERIA_.html::003 |
| IBERIA - QUISIERA TOMAR VENENO | 2 | 1 | G- | IBERIA final.html::009, IBERIA_.html::005 |
| JAMBAO - | 4 | 4 | D- | Mix Jambao_.html::003, Mix Jambao_.html::004, Mix Jambao_.html::005, Mix Jambao_.html::006 |
| JORGE EDUARDO MALA MUJER | 2 | 1 | C- | BRHOTHER.html::002, CACHACAS.html::017 |
| KARICIA / Karicia - | 10 | 9 | A-, B-, E- | CUMBIA ARGENTINA.html::009, INGLES.html::016, KARICIA.html::001, KARICIA.html::006, KARICIA.html::007, KARICIA.html::008 |
| KARMESY - mix corali - | 2 | 1 | G- | CORALI_.html::013, TANDA 4.html::003 |
| KORIS | 6 | 3 |  | CUMBIA ARGENTINA.html::016, INGLES.html::023, KORIS FINAL.html::001, KORIS FINAL.html::009, KORIS_.html::001, TANDA 1.html::011 |
| KORIS CARAJO | 3 | 2 | G- | KORIS FINAL.html::007, KORIS_.html::006, TANDA 1.html::015 |
| Korys - Cuando | 2 | 1 | B- | KORIS_.html::004, TANDA 1.html::013 |
| Korys - Lloraras | 3 | 2 | C | KORIS FINAL.html::004, KORIS_.html::003, TANDA 1.html::012 |
| kribensis - Hay Corazon | 2 | 1 | G- | CORALI_.html::008, TANDA 3.html::011 |
| KRIBENSIS - Mañana Partire | 3 | 2 | C- | CORALI_.html::016, TANDA 4.html::006, TANDAS.html::049 |
| KRIBENSIS - Mi Destino | 2 | 1 | C- | CORALI_.html::007, TANDA 3.html::010 |
| LA BAMBA | 3 | 1 |  | CUMBIA ARGENTINA.html::026, GUITARRA.html::007, INGLES.html::033 |
| La base / La base - | 2 | 2 |  | Cumbia Villera_.html::008, Cumbia Villera_.html::010 |
| La furia - | 2 | 2 | Dm, G- | La furia_.html::002, La furia_.html::005 |
| La ladrona | 3 | 1 | E- | ECLIPSE.html::006, nueva tanda.html::008, TANDA 5.html::013 |
| La Nueva Luna / La Nueva Luna - | 2 | 2 | G- | NUEVA LUNA.html::004, NUEVA LUNA.html::005 |
| La Repandilla - Ahora Llega Mi Cumbia | 2 | 1 | G#- | INGLES.html::002, REPANDILLA.html::005 |
| LASSER - Amor de primavera | 2 | 1 | E- | LASER_.html::002, TANDA 2.html::003 |
| LASSER - Madrecita mia | 2 | 1 | F#- | LASER_.html::003, TANDA 2.html::004 |
| LASSER - Por dinero | 2 | 1 | F#- | LASER_.html::004, TANDA 2.html::005 |
| Lejos de ti | 2 | 1 | F#m | BALADAS.html::010, TYNKU.html::009 |
| LOS CAPOS / Los capos - | 2 | 2 |  | LOS CAPOS FINAL.html::001, LOS CAPOS FINAL.html::010 |
| Los Iracundos - INFIDELIDAD | 2 | 1 | A- | LENTOS.html::003, TANDA 1.html::021 |
| Los Iracundos - puerto mont | 2 | 1 | D- | LENTOS.html::005, TANDA 1.html::022 |
| LOS KORYS - ZAPATO VIEJO | 2 | 2 | E- | KORIS FINAL.html::002, KORIS_.html::002 |
| Los Mirlos - | 2 | 2 | A, B- | MIRLOS.html::002, MIRLOS.html::005 |
| Los Ronisch - 4 cervezas | 2 | 1 | D#- | CORALI_.html::019, TANDA 4.html::008 |
| M | 3 | 3 | B-, E- | Maroyu  1.html::007, Maroyu FINAL.html::010, Maroyu FINAL.html::011 |
| Mala Mujer - JORGE EDUARDO | 2 | 1 |  | CUMBIA ARGENTINA.html::003, INGLES.html::010 |
| MALAGATA / Malagata | 5 | 3 | Em, F | CUMBIA ARGENTINA.html::022, INGLES.html::029, MALAGATA.html::001, MALAGATA.html::002, MALAGATA.html::004 |
| MAMBA | 2 | 1 | A | CUMBIA ARGENTINA.html::001, INGLES.html::001 |
| MARIO LUIS / Mario Luis - | 3 | 3 | C#-, D- | MARIO LUIS.html::001, MARIO LUIS.html::002, MARIO LUIS.html::004 |
| MAROYU / Maroyu / MAROYU - | 8 | 5 | G | CUMBIA ARGENTINA.html::025, INGLES.html::032, Maroyu  1.html::001, Maroyu 2.html::001, Maroyu FINAL.html::001, Maroyu FINAL.html::006 |
| MAROYU - JAMAS JAMAS | 2 | 1 | B- | Maroyu  1.html::006, TANDA 2.html::024 |
| MAROYU - Maldito Licor D- | 2 | 2 |  | Maroyu FINAL.html::005, TANDAS.html::039 |
| MAROYU - Me he Enamorado | 2 | 2 | C- | Maroyu FINAL.html::008, TANDAS.html::040 |
| MAROYU - Por Ella | 4 | 3 | A-, E- | Maroyu FINAL.html::003, Maroyu FINAL.html::004, TANDA 2.html::025, TANDAS.html::037 |
| MAROYU - Primer hombre | 3 | 1 | D- | Maroyu  1.html::003, Maroyu FINAL.html::012, TANDA 2.html::021 |
| ME ARREPIENTO | 2 | 2 | B-, C- | CUMBIA LENTA.html::009, TANDA 1.html::006 |
| MIGUEL ORIAS | 2 | 1 |  | CUMBIA ARGENTINA.html::019, INGLES.html::026 |
| Mix CORALI | 2 | 1 |  | CORALI  chicha.html::002, CORALI FINAL.html::002 |
| Mix Delirios | 2 | 1 |  | DELIRIOS.html::002, DELIRIOS_.html::002 |
| Mix Enlace | 2 | 1 |  | ENLACE  FINAL.html::001, ENLACE  FINAL.html::002 |
| Mix Enlace - Onda Kumbiera | 2 | 1 |  | SACAR.html::016, SACAR.html::017 |
| MIX - Entre mis sueños/Rosita | 2 | 2 | E | EMMERSON_1.html::003, TANDA 3.html::016 |
| Mix Iberia | 2 | 1 |  | IBERIA final.html::002, IBERIA_.html::002 |
| Mix lasser | 2 | 1 |  | LASER FINAL.html::001, LASER_.html::001 |
| Mix Maroyu | 3 | 1 |  | Maroyu  1.html::002, Maroyu 2.html::002, Maroyu FINAL.html::002 |
| Mix Russkaya | 2 | 1 |  | RUSKAYA _1.html::002, RUSKAYA_.html::002 |
| Mix Son master | 2 | 1 |  | DUKES.html::006, SON MASTER FINAL.html::002 |
| MIX TRISTE MI DESTINO (en vivo) - EMERSON Y SU ENCANTO | 2 | 1 | F#- | EMMERSON_1.html::004, TANDA 3.html::017 |
| Mujer interesada | 2 | 1 | B- | CORALI_.html::015, TANDA 4.html::005 |
| NANCY | 3 | 1 |  | CUMBIA ARGENTINA.html::015, GUITARRA.html::005, INGLES.html::022 |
| NECTAR / NECTAR - | 7 | 6 | B-, F#- | NECTAR.html::001, NECTAR.html::003, NECTAR.html::004, NECTAR.html::005, NECTAR.html::006, NECTAR.html::007 |
| No Puedo Mas - Miguel Orias | 2 | 1 |  | CUMBIA ARGENTINA.html::005, INGLES.html::012 |
| Noa Noa - | 2 | 2 |  | Mix Noa Noa_.html::003, Mix Noa Noa_.html::004 |
| NUEVA LUNA | 4 | 2 |  | CUMBIA ARGENTINA.html::012, GUITARRA.html::002, INGLES.html::019, NUEVA LUNA.html::001 |
| PAR DE ANILLOS | 3 | 2 | E- | CUMBIA ARGENTINA.html::004, CUMBIA LENTA.html::007, INGLES.html::011 |
| PERUANO | 3 | 1 |  | CUMBIA ARGENTINA.html::014, GUITARRA.html::004, INGLES.html::021 |
| PUNTOS - | 4 | 4 | A, A-, B-, E- | CACHACAS.html::003, CACHACAS.html::004, CACHACAS.html::005, CACHACAS.html::006 |
| Que Lloro | 2 | 1 | A | CUMBIA ARGENTINA.html::002, INGLES.html::005 |
| REPANDILLA / REPANDILLA - | 2 | 2 |  | REPANDILLA.html::001, REPANDILLA.html::003 |
| RONISCH COMO TE BURLAS | 2 | 2 | C#- | RONISH FINAL.html::007, RONISH_.html::010 |
| RONISH / RONISH - | 9 | 6 | C#-, C+, C-, D+, F#- | RONISH FINAL.html::001, RONISH FINAL.html::005, RONISH FINAL.html::009, RONISH FINAL.html::010, RONISH FINAL.html::013, RONISH FINAL.html::014 |
| RONISH - COMO PUDE AMARTE | 2 | 1 | D- | RONISH_.html::007, TANDA 4.html::012 |
| RONISH - HAY MAS DOLOR | 2 | 1 | C#- | RONISH_.html::008, TANDA 4.html::013 |
| RONISH - La plaza | 2 | 2 | F- | RONISH FINAL.html::006, RONISH_.html::011 |
| ROSSYWAR / ROSSYWAR- | 2 | 2 | G- | ROSSYWAR.html::001, ROSSYWAR.html::003 |
| RUSKAYA | 2 | 1 |  | RUSKAYA _1.html::001, RUSKAYA_.html::001 |
| Sabor Sabor - Quien No Lloro por Amor | 2 | 2 | D#- | SABOR SABOR final.html::002, TANDAS.html::004 |
| Sarita Colonia C+ | 2 | 1 | C | ADRIAN Y LOS DADOS NEGROS.html::005, TANDAS.html::023 |
| Scorpio - Un par de cervezas | 2 | 1 | B- | LASER_.html::007, TANDA 2.html::007 |
| SEBASTIAN MENDOZA / Sebastian Mendoza | 2 | 2 |  | SEBASTIAN MENDOZA.html::001, SEBASTIAN MENDOZA.html::002 |
| Si Te Vas / Si te vas | 3 | 2 | G- | FEMENINO.html::013, INGLES.html::008, TANDA 1.html::017 |
| SOBRINOS DEL TIO - Donde Estara mi Amor / SOBRINOS DEL TIO - DONDE ESTARA MI AMOR | 2 | 2 | B, SOL | CACHACAS.html::014, TANDA 1.html::008 |
| SOBRINOS DEL TIO - PIENSA EN MI LLORA POR MI | 2 | 1 | G- | CACHACAS_1.html::004, TANDA 1.html::007 |
| Sociedad de Juliaca Eres Tu | 2 | 2 | G- | RUSKAYA _1.html::010, RUSKAYA_.html::006 |
| Sociedad - Ya no Te Quiero Más | 2 | 2 | B- | RUSKAYA _1.html::011, RUSKAYA_.html::008 |
| SOL DE AMERICA LOS SOLES URPI | 2 | 1 | B- | CUECAS.html::006, poly.html::004 |
| SOMBRAS | 2 | 1 |  | SOMBRAS.html::001, SOMBRAS.html::002 |
| Sonora Skandalo - Costumbre HABLAME DE TI | 2 | 1 | A- | BRHOTHER.html::003, CACHACAS.html::018 |
| TANDA | 5 | 5 | A | TANDA 2.html::001, TANDA 3.html::001, TANDA 4.html::001, TANDA 5.html::001, TANDAS.html::001 |
| TANDA 1 | 2 | 2 | A | TANDA 1.html::001, TANDAS.html::002 |
| Te Di Mi Cariño | 2 | 1 |  | INGLES.html::006, LOS CAPOS FINAL.html::011 |
| TEORIA MUSICAL | 3 | 1 |  | PIANO ESCALAS MAYORES.html::001, PIANO ESCALAS MENORES.html::001, TEORIA MUSICAL.html::001 |
| TODO LO APRENDI DE TI | 2 | 1 | A- | BRHOTHER.html::006, CACHACAS.html::021 |
| Truenos - cervecita blanca | 3 | 1 | B- | LASER FINAL.html::008, LASER_.html::008, TANDA 2.html::008 |
| Truenos - Dos Cervecitas | 2 | 1 | A- | LASER_.html::009, TANDA 2.html::009 |
| VOLTA G | 4 | 1 | A | AGUILAS.html::001, DISCOS.html::001, LENTOS.html::001, Voltage.html::001 |
| Yerba Brava / Yerba Brava - | 2 | 2 |  | Cumbia Villera_.html::002, Cumbia Villera_.html::004 |
| Yheison Pumita - Brindo Con Mis Amigos | 2 | 1 | C- | CORALI_.html::010, TANDA 3.html::013 |
| Yheison Pumita - Destrozas Mi Corazón | 2 | 1 | G- | CORALI_.html::009, TANDA 3.html::012 |
| Yheison Pumita - no hay perdón | 2 | 1 | C- | CORALI_.html::011, TANDA 3.html::014 |
| Yheison Pumita - Traicionera | 2 | 1 | G- | CORALI_.html::014, TANDA 4.html::004 |
| ZAPATEO | 2 | 1 |  | SACAR_1.html::002, SACAR_1.html::009 |
| ZAPATEOS | 2 | 1 | A | Copia de ZAPATEOS.html::001, ZAPATEOS.html::001 |

Los grupos numéricos/genéricos y las etiquetas de artista pueden juntar contenidos diferentes; la clave normalizada se usa exclusivamente para priorizar cotejo y nunca reemplaza los valores originales.
