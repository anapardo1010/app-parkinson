# Investigación legal: datos personales en Tulipán

Versión 0.1 · 30 de diciembre de 2026
**Provisional: pendiente de revisión legal**

Este documento reúne lo que la ley mexicana pide para una app como Tulipán. Lo preparó el equipo con ayuda de un
asistente de IA. **No es una opinión legal.** Las dudas para el abogado están en [revision-abogado.md](revision-abogado.md).

## 1. Qué normas aplican

| Clave | Norma | Estado al 30 de diciembre de 2026 |
| --- | --- | --- |
| **Ley** | Ley Federal de Protección de Datos Personales en Posesión de los Particulares | Vigente. DOF 20-03-2025; última reforma DOF 14-11-2025, que solo cambió el art. 4 (normas supletorias) |
| **Regl.** | Reglamento de la ley **de 2010** | DOF 21-12-2011. No encontramos uno nuevo; ver abajo |
| **Lin.** | Lineamientos del Aviso de Privacidad | DOF 17-01-2013. Hechos para la ley de 2010; misma duda que el Reglamento |
| **LGS** | Ley General de Salud | Vigente. Última reforma DOF 15-01-2026 |
| **RIS** | Reglamento de la LGS en Materia de Investigación para la Salud | Última reforma DOF 02-04-2014 |
| **NOM-012** | NOM-012-SSA3-2012, investigación en seres humanos | DOF 04-01-2013. No encontramos que se haya sustituido |
| **CCF**, **LFPA**, **CNPCF** | Código Civil Federal, Ley Federal de Procedimiento Administrativo, Código Nacional de Procedimientos Civiles y Familiares | Se usan para plazos y capacidad jurídica |

**Autoridad:** la Secretaría Anticorrupción y Buen Gobierno (Ley art. 2-XV, 38 y 39). Lo que otras normas dicen del INAI se entiende
referido a la autoridad que tomó sus funciones (transitorio Cuarto del decreto del 20-03-2025).

**El Reglamento está en duda.** El transitorio Décimo Segundo dio 90 días naturales para adecuar los reglamentos. El plazo venció y no
encontramos uno nuevo. La Cámara de Diputados todavía publica el de 2011 en su lista de reglamentos de leyes vigentes, y guías
privadas de 2026 lo tratan como aplicable en lo que no contradiga la ley. No encontramos una confirmación oficial.
Por eso aquí cada requisito se apoya primero en la ley, y el Reglamento y los Lineamientos se usan como **criterio más exigente**.

> **Cuidado al citar:** el Reglamento y los Lineamientos remiten a los artículos de la ley de 2010, con otra numeración.
> Por ejemplo, su "artículo 32 de la Ley" (plazos ARCO) es hoy el art. 31.

**A quién aplica.** A toda persona física o moral privada que trata datos personales (Ley art. 2-XVI). La excepción para uso
"exclusivamente personal" (art. 1-II) no sirve aquí. El **responsable** es quien decide sobre los datos; hoy, de forma provisional,
Araliz López Pintor como persona física.

## 2. Qué datos son y por qué se pueden guardar

- Los datos de salud son **sensibles** (Ley art. 2-VI): medicamentos, tomas, estado *off*, ánimo, cuestionarios, citas, año de diagnóstico.
  El solo hecho de tener cuenta como persona con Parkinson ya revela salud.
- Una base con datos sensibles solo puede crearse para fines legítimos, concretos y acordes con lo que hace el responsable
  (Ley art. 8, segundo párrafo; Regl. art. 56).
- Solo se piden los datos necesarios, y los sensibles por el **mínimo tiempo** posible (Ley art. 12; Regl. arts. 45 y 46).
- Usarlos para algo distinto de lo que dice el aviso exige un consentimiento nuevo (Ley art. 11).

## 3. Aviso de privacidad

### 3.1 Integral: elementos obligatorios

| # | Elemento | Ley 2025 | Reglamento 2011 / Lineamientos 2013 |
| --- | --- | --- | --- |
| 1 | Identidad y domicilio del responsable | art. 15-I | Lin. 20-I y 21 (nombre completo, calle, número, colonia, ciudad, municipio, C. P., estado) |
| 2 | Datos que se tratan | art. 15-II | Lin. 20-II y 22 (sin "entre otros" ni "por ejemplo") |
| 3 | Cuáles son sensibles | art. 15-II | Lin. 20-III y 23 |
| 4 | Finalidades, y cuáles requieren consentimiento | art. 15-III | Regl. arts. 40 y 41; Lin. 24 (distinguir necesarias de no necesarias) |
| 5 | Cómo negarse a las finalidades no necesarias | art. 15-IV | Regl. arts. 14 y 42; Lin. 20-V y 25 |
| 6 | Opciones para limitar el uso o la divulgación | art. 15-IV | Lin. 20-X y 30 |
| 7 | Transferencias, y si la persona las acepta | art. 35 | Regl. art. 68; Lin. 20-VI, 20-VII, 26 y 27 |
| 8 | Medios y procedimiento para derechos ARCO | art. 15-V | Regl. arts. 90 y 102; Lin. 20-VIII y 28 (requisitos, plazos, medios de respuesta, quién atiende) |
| 9 | Cómo revocar el consentimiento | art. 7, último párrafo | Regl. art. 21; Lin. 20-IX y 29 |
| 10 | Datos que se obtienen de forma automática | (art. 15-II) | Regl. art. 14, último párrafo; Lin. 20-XI y 31 |
| 11 | Cómo se avisan los cambios | art. 15-VI | Lin. 20-XII, 32 y 33 |
| 12 | Decisiones automáticas sin una persona | art. 26-II (da derecho a oponerse) | Regl. art. 112 (hay que informarlo) |

La ley de 2025 pide menos que la de 2010 en el texto del aviso. Incluimos los doce elementos para cumplir con las dos lecturas.
Omitir un elemento del art. 15 es una infracción (Ley art. 58-V).

El aviso debe ser sencillo, claro y fácil de entender (Regl. art. 24; Lin. 10). Las casillas no pueden venir marcadas y el texto no
debe empujar a elegir una opción (Lin. 10-III y 10-IV).

### 3.2 Simplificado: elementos obligatorios

Una app obtiene datos por medio electrónico. Por eso debe mostrar primero el **simplificado** (Ley art. 16-II), con:

- las fracciones I a IV del art. 15: responsable y domicilio, datos y cuáles son sensibles, finalidades, y opciones para limitar el uso;
- el **sitio** donde se consulta el integral. Debe estar disponible en el mismo medio, gratis y siempre (Lin. 37).

Los Lineamientos piden además distinguir las finalidades necesarias de las que no lo son, y decir cómo negarse a estas (Lin. 36).

La ley de 2025 pide más que los Lineamientos de 2013: ahora los datos y las opciones también van en el simplificado.

**Cuándo:** antes de obtener los datos (Regl. arts. 11 y 27; Lin. 12-I). Probar que se mostró le toca al responsable (Regl. art. 31).

## 4. Consentimiento expreso

- Debe ser libre, específico e informado (Ley art. 2-IV; Regl. art. 12).
- Para datos sensibles debe ser **expreso y por escrito**, con firma autógrafa, firma electrónica "o cualquier mecanismo de
  autenticación que al efecto se establezca" (Ley art. 8).
- En medios digitales vale un procedimiento que **identifique a la persona y recabe su consentimiento** (Regl. art. 19).
- Tiene que haber una prueba clara, y la carga de probar es del responsable (Regl. arts. 12 y 20).
- Recabar datos sin el consentimiento expreso exigible es infracción (Ley art. 58-XIII). Con datos sensibles, la multa puede aumentar
  hasta dos veces (art. 59).

**Mecanismo propuesto para la app**

1. La persona ve el aviso simplificado, con enlace al integral.
2. Confirma que es ella con el código de 6 dígitos que llega a su correo (spec 005b).
3. Toca "Acepto". El botón nunca viene elegido y "No acepto" tiene el mismo tamaño.
4. Se guarda: cuenta, documento, versión, fecha y hora, y si aceptó o no. El historial solo se agrega.

El texto exacto de cada versión debe conservarse. Sin él no se puede probar qué aceptó la persona.

**Orden:** en 005b la aceptación (paso 3) va antes del correo confirmado (paso 4). En ese momento todavía no se sabe quién acepta.
Hay dos salidas: pedir el "Acepto" después del código, o guardar la aceptación solo cuando el código se confirme.

## 5. Finalidades: necesarias y opcionales

- El aviso distingue las que requieren consentimiento (Ley art. 15-III) y las que no son necesarias para el servicio (Regl. art. 41).
- La persona puede negarse a las opcionales **sin perder el servicio** (Regl. art. 42).

| Finalidad | Tipo | Consentimiento |
| --- | --- | --- |
| Cuenta, registro, recordatorios, evolución, resumen, acompañantes y avisos | Necesaria | De uso, expreso |
| Seguridad y corrección de fallas, sin datos de salud | Necesaria | Se informa en el aviso |
| Investigación sobre Parkinson | **Opcional** | De investigación, expreso y aparte |
| Publicidad o venta de datos | **No se hace** | — |

## 6. Encargados, transferencias y datos fuera de México

- **Encargado:** trata datos por cuenta del responsable (Ley art. 2-XII). Darle datos es una **remisión** (Regl. art. 2-IX).
  No requiere consentimiento ni aviso, sea en México o fuera (Regl. art. 53).
- **Transferencia:** dar datos a alguien distinto de la persona, el responsable o el encargado (Ley art. 2-XX). Requiere informar y, salvo
  las excepciones del art. 36, consentimiento (Ley art. 35; Regl. art. 68).
- **La ley no obliga a alojar los datos en México.** El responsable responde por ellos aunque el encargado esté fuera (Regl. art. 47).
- Hace falta un contrato que delimite el encargo (Regl. art. 51). En la nube, el proveedor debe además informar sus subcontrataciones,
  no volverse dueño de los datos, guardar confidencialidad y borrar al terminar (Regl. art. 52).

Aunque no es obligatorio, el aviso **sí nombra** a los proveedores y dice que están en Estados Unidos. Es más honesto y evita sorpresas.

| Proveedor | Para qué | Contrato de datos (consultado el 30-12-2026) | Atención |
| --- | --- | --- | --- |
| Supabase | Base de datos y cuentas; Virginia, EE. UU. | [DPA](https://supabase.com/legal/dpa) dentro de sus términos. Borra en 30 días al terminar | Metadatos y registros técnicos pueden procesarse en otra región. Pide que el cliente obtenga el consentimiento expreso para salud |
| Google (Gmail) | Correos con el código **durante el piloto** (005b) | Sin revisar | Los correos enviados quedan en la cuenta, y la lista de destinatarios revela salud. Una cuenta personal mezcla esos datos con los de una persona: 005b la acepta solo mientras el piloto sea de 3 personas |
| Resend | Correos con el código, **al publicar en tiendas** | [DPA](https://resend.com/legal/dpa). Opera en EE. UU. Borra en 90 días al cerrar la cuenta | Conserva datos de uso de la cuenta como responsable propio. Al cambiar de Gmail a Resend hay que actualizar el aviso |
| Expo | Avisos push | [Preguntas frecuentes](https://docs.expo.dev/push-notifications/faq/): no guarda el contenido más allá de la entrega | **No encontramos un contrato de encargo.** El aviso pasa después por Google |
| Respaldo semanal: GitHub Actions y un almacén por definir (005a) | Copia cifrada de **toda** la base | Sin revisar: falta elegir el almacén | El archivo se genera en GitHub antes de cifrarse. Ambos son encargados y deben aparecer en el aviso |
| Errores (Sentry u otro) | Fallas de la app | [DPA de Sentry](https://sentry.io/legal/dpa/) | **Su contrato prohíbe enviar datos de salud.** 017 debe garantizar que no salgan |

El spec dice que ningún proveedor usa datos para fines propios. Eso es cierto para los datos de salud según estos contratos, pero
algunos conservan datos de uso de su servicio. El aviso lo dice con esa precisión.

**¿Un acompañante es un tercero?** La persona decide invitarlo y puede retirarlo. Lo tratamos como acceso que ella autoriza, no como
transferencia del responsable. El abogado debe confirmarlo.

**¿Y la investigación?** Si quien investiga es una institución distinta del responsable, darle la exportación **es una transferencia** y el
consentimiento debe nombrarla.

## 7. Derechos ARCO

Acceso, Rectificación, Cancelación y Oposición (Constitución art. 16; Ley arts. 21 a 27).

| Tema | Regla | Artículo |
| --- | --- | --- |
| Quién | La persona o su representante legal | Ley art. 21 y 27 |
| Qué lleva la solicitud | Nombre y medio para responder; identidad; datos y derecho de que se trata; en rectificación, la corrección y su sustento | Ley arts. 28 y 30 |
| Quién la atiende | Una persona o área designada | Ley art. 29 |
| Pedir información que falta | Una vez, en 5 días; la persona tiene 10 para responder | Regl. art. 96 |
| Responder | Máximo **20 días** | Ley art. 31 |
| Cumplir lo aprobado | En los **15 días** siguientes a la respuesta | Ley art. 31 |
| Ampliar | Una sola vez, por un periodo igual y con justificación | Ley art. 31; Regl. art. 97 |
| Costo | Gratis; solo envío o copias | Ley art. 34 |
| Identidad | Valen medios electrónicos o los que establezca el responsable | Regl. arts. 89-I y 91 |
| Acceso | En formato legible, electrónico si así se previó | Ley art. 32; Regl. art. 102 |
| Inconformidad | Ante la Secretaría, en 15 días desde la respuesta, o al vencer el plazo sin respuesta | Ley art. 40 |

"Días" siempre son **hábiles** (Ley art. 2-VIII).

**Cuándo se puede negar** (Ley art. 33): no se acredita la identidad, el responsable no tiene los datos, se dañan derechos de otra persona,
hay un impedimento legal o de autoridad, o ya se hizo. La negativa puede ser parcial. Siempre se explica el motivo por el mismo medio y
se informa del derecho a acudir a la autoridad (Regl. art. 100). El art. 25 lista cuándo no hay obligación de cancelar.

**Oposición a cálculos automáticos** (Ley art. 26-II): la app calcula puntajes y horarios frecuentes de *off* sin que intervenga una
persona. El derecho aplica si eso produce efectos jurídicos no deseados o **afecta de manera significativa** a la persona. No es claro que
sea el caso, porque la app no decide nada por ella. Por prudencia, el aviso lo informa y ofrece oponerse.

## 8. Revocar el consentimiento

- En cualquier momento, sin efectos hacia atrás (Ley art. 7).
- Con un medio sencillo y gratuito, **al menos el mismo** por el que se otorgó (Regl. art. 21). Si se aceptó con un toque, se revoca con un toque.
- Los plazos no pueden pasar de los de ARCO, y hay que avisar a los encargados (Regl. art. 21).
- Revocar investigación no afecta el uso de la app (Regl. art. 42).
- Revocar el consentimiento **de uso** termina el servicio: sin él no se pueden tratar datos de salud. Se atiende como una cancelación.

## 9. Política de cancelación

### 9.1 Qué dice la ley

1. La cancelación abre un periodo de **bloqueo** y después se **suprime** el dato (Ley art. 24).
2. Bloqueado significa que solo se conserva, para posibles responsabilidades. Nadie lo trata ni lo consulta (Ley art. 2-III; Regl. art. 108).
3. El bloqueo dura lo que la **prescripción** de las acciones derivadas de la relación (Ley art. 24). **La ley no da un número.**
4. Al terminar, se avisa a la persona (Ley art. 24). El plazo se le informa desde la respuesta a su solicitud (Regl. art. 107-I).
5. El responsable documenta sus plazos y procedimientos, y prueba que los cumple (Regl. arts. 38 y 39).
6. **Aunque nadie lo pida**, los datos que ya no son necesarios se bloquean y se suprimen (Ley art. 10; Regl. art. 37).

El punto 6 obliga a tener una regla para cuentas abandonadas y para el fin del proyecto. **Propuesta provisional:** tras 2 años sin usar la
cuenta, se avisa por correo; si no hay respuesta en 30 días, se bloquea como en una cancelación. Al terminar el proyecto, igual.

### 9.2 Cuánto dura el bloqueo

| Posible responsabilidad | Plazo | Artículo |
| --- | --- | --- |
| Daño por actos ilícitos | 2 años | CCF arts. 1161-V y 1934 |
| Multas de la autoridad | 5 años | LFPA art. 79 (supletoria por Ley art. 4) |
| Incumplimiento de contrato, regla general | 10 años | CCF art. 1159 |

**Propuesta provisional: 5 años.** Cubre las multas y los daños, y respeta la regla del mínimo tiempo para datos sensibles (Ley art. 12).
Si el abogado considera que manda la acción por contrato, serían 10. El plazo debe ser un valor de configuración, no un número fijo en el código.

### 9.3 Qué hace Tulipán

| Paso | Cuándo | Qué pasa |
| --- | --- | --- |
| 1. Solicitud | Día 0 | Se registra con fecha y se da acuse |
| 2. Bloqueo | **De inmediato** (la ley da más tiempo) | Nadie ve los datos, tampoco los acompañantes. No hay avisos, resúmenes ni exportaciones |
| 3. Respuesta | Hasta 20 días hábiles | Se confirma el bloqueo y se dice cuándo termina |
| 4. Arrepentirse | Mientras dure el bloqueo | La persona puede pedir que se reactive su cuenta, con un consentimiento nuevo |
| 5. Anonimización | Al terminar el bloqueo | Una sola operación, en el servidor e irreversible. Ver 9.5 |
| 6. Aviso final | Enseguida | Se avisa a la persona **ya hecho** (Ley art. 24). La operación usa el correo solo para este envío y no lo guarda |

### 9.4 Anonimizar no es suprimir: el punto más delicado

El Reglamento define suprimir como "eliminar, borrar o destruir" (art. 2-XII). La constitución del proyecto (§5) no permite borrar.
**Argumento para reconciliarlos:** la ley protege datos de una persona identificada o identificable (art. 2-V). Tras una **disociación** ya no
se pueden asociar a ella "por su estructura, contenido o grado de desagregación" (art. 2-IX), y ese tratamiento no pide consentimiento
(art. 9-III). El dato **personal** queda suprimido aunque quede una fila sin dueño.

El argumento es razonable, pero **no encontramos una norma que diga expresamente que anonimizar equivale a suprimir**. Si el abogado no lo
acepta, habrá que cambiar la constitución para permitir el borrado al final del bloqueo.

### 9.5 La operación de anonimización

**Excepción aprobada por el proyecto el 30 de diciembre de 2026** a la regla "nunca borrar", con estos límites:

| Regla | Valor |
| --- | --- |
| Cuándo | Solo al terminar el bloqueo, en tres casos: la persona pidió la cancelación, la cuenta lleva 2 años sin uso, o el proyecto terminó |
| Cómo | Una única operación, que corre **solo en el servidor**. La app no puede ejecutarla |
| Registro | Queda en `bitacora_acceso`, sin copiar los valores anteriores ni la equivalencia de fechas |
| Registros clínicos | **No se borra ninguno.** Se conservan qué se tomó u omitió, los estados *off* y los puntajes |

**Qué cambia**

| Dato | Campos de hoy | Qué se hace |
| --- | --- | --- |
| Nombre y correo | `usuario.nombre`, `usuario.correo`, `paciente.nombre_preferido` y la cuenta de acceso de Supabase | Se vacían |
| Notas libres y comentarios | `cita.notas`, `reporte_contacto.comentario` | Se vacían |
| Indicaciones del medicamento | `prescripcion.indicaciones` | Se vacían |
| Médico y lugar de la cita | `cita.medico`, `cita.lugar` | Se vacían |
| Respuestas escritas | `respuesta.valor_texto` | Se vacían. Las de opción y los números se conservan |
| Estado donde vive | `paciente.estado_codigo` | Se vacía |
| Año de nacimiento | `paciente.anio_nacimiento` | Rango de 5 años (por ejemplo, 1950 a 1954) |
| Fechas | Todas las del expediente | Relativas: día 1, día 2… Se conservan la **hora del día** y el **orden** |

**Cómo hacer relativas las fechas**

- El día 1 es el primer registro de la persona. Se usa el **mismo** punto de partida en todas sus tablas, para conservar el orden.
- Ese punto de partida **no se guarda** en ningún lado. Quien lo tenga recupera las fechas reales.
- La fecha real también está en lugares menos visibles, y ahí hay que cambiarla o quitarla:
  - las marcas del sistema (`creado_en`, `actualizado_en`, `eliminado_en`);
  - la bitácora, los avisos, las invitaciones y los consentimientos de esa persona;
  - el **identificador de cada dosis**, que se calcula con el horario y la fecha (hoy `dos-<horario>-<fecha>`; UUID v5 en 005c).
    Probando fechas se puede descubrir la real, así que necesita un identificador nuevo al azar.
- Las columnas de fecha y de año no aceptan hoy "día 1" ni un rango. El spec que construya la operación decide cómo guardarlos.

El cambio a la constitución lo hace la sesión central. Mientras no esté integrado, la operación no se programa.

### 9.6 Lo que la excepción no cubre

Con lo aprobado, reconocer a alguien es mucho más difícil. Quedan estos puntos, **sin aprobar**, que el abogado debe valorar (duda 1):

| Dato que se conserva | Riesgo | Qué haría falta |
| --- | --- | --- |
| Año de diagnóstico y sexo | Junto con el rango de edad, reducen el grupo | Pasar el año a rango o a "años desde el diagnóstico" |
| Teléfono (la tabla lo permite; hoy no se pide) | Identifica | Vaciarlo, si algún día se pide |
| Identificadores de persona y cuenta, y vínculos con acompañantes | Un acompañante activo puede señalar a quién acompañaba | Cambiarlos o romper la relación |
| Llave del código de investigación (007) | Permite volver a relacionar con lo exportado | Eliminar la equivalencia de esa persona |
| Identificador de notificaciones | Apunta a su celular | Eliminarlo |
| Respaldos, celulares de acompañantes y proveedores | Un respaldo viejo puede "revivir" datos | Vencerlos y repetir la operación al restaurar |

Por eso el aviso **no promete** que sea imposible reconocer a la persona.

**Fin del proyecto:** el bloqueo dura años después de cerrar. Alguien debe quedar a cargo de los datos y del servidor hasta ejecutar la
operación. Falta decidir quién.

**La cuenta de un acompañante** se cancela igual. Lo que registró sobre la persona es dato de salud **de ella** y se conserva, sin el
nombre del acompañante.

## 10. Seguridad y vulneraciones

- Medidas administrativas, técnicas y físicas según el riesgo y la sensibilidad (Ley art. 18; Regl. arts. 57 y 60).
- Acciones concretas: inventario de datos, funciones de cada quien, análisis de riesgos y de brecha, plan, revisiones, capacitación
  (Regl. art. 61). Con datos sensibles, revisar una vez al año (Regl. art. 62).
- Confidencialidad de todo el equipo, aun después de salir del proyecto (Ley art. 20).
- **Vulneración:** pérdida, robo, copia, acceso o cambio no autorizado (Regl. art. 63). Si afecta de forma significativa, se informa
  **de inmediato** a la persona (Ley art. 19).
- El mensaje dice qué pasó, qué datos, qué puede hacer la persona, qué se corrigió y dónde pedir informes (Regl. art. 65).
  Después se analizan las causas (Regl. art. 66).
- No encontramos en la ley la obligación de avisar también a la autoridad.

## 11. Investigación científica y anonimización

### 11.1 Protección de datos

- Investigar con datos de salud identificables requiere consentimiento expreso y aparte (Ley arts. 8 y 11; Regl. art. 42).
- Los datos **disociados** no requieren consentimiento (Ley art. 9-III). La constitución del proyecto lo pide de todos modos.
- **La exportación del spec 007 no es anónima mientras exista la llave.** Usa un código (HMAC) por persona. Quien tenga la llave puede volver a
  relacionarlo, y una serie larga de tomas y síntomas puede señalar a alguien. Es **seudonimización**.
  A la persona se le dice "sin su nombre, con un código", no "anónimo".
- Revocar no tiene efecto hacia atrás (Ley art. 7): la persona sale de las exportaciones siguientes, y las ya usadas no se pueden deshacer.
  Esto se le explica **antes** de aceptar.

### 11.2 Reglas de investigación en salud

- Se requiere **consentimiento informado por escrito** (LGS art. 100-IV; RIS arts. 14-V, 20 y 21).
- La carta la aprueba el **Comité de Ética** (RIS arts. 22-II y 109) y la firman la persona y **dos testigos** (RIS art. 22-III y IV).
- El comité dictamina también estudios que solo **usan datos** de personas (LGS art. 41 Bis-II). Las instituciones de educación
  superior pueden integrar el suyo (LGS art. 98, reforma del 15-01-2026).
- Cuestionarios y revisión de expedientes son "sin riesgo" solo si no se identifica a la persona **ni se tratan aspectos sensitivos de su
  conducta** (RIS art. 17-I). Preguntar por ánimo puede subir la categoría.
- El art. 23 del RIS está derogado desde 2014. No se debe citar como permiso para prescindir del escrito.
- Solo puede hacerse por **profesionales de la salud, en instituciones médicas** vigiladas por la autoridad sanitaria (LGS art. 100-V), y bajo
  la responsabilidad de una **institución de atención a la salud** (RIS art. 14-VI). También pide el dictamen de los comités y la autorización
  de quien dirige la institución (RIS art. 14-VII y VIII). Hoy Tulipán no tiene definida esa institución.
- Dirige un profesional de la salud (NOM-012 num. 10.1). Quien investiga no obtiene personalmente el consentimiento de
  quien dependa de él (RIS art. 24; NOM-012 num. 10.7). Importa si se invita a pacientes propios.
- Hay que proteger la identidad también al publicar (RIS art. 16; NOM-012 num. 12.3).

**Consecuencia práctica:** no conviene pedir el consentimiento de investigación en el piloto antes de que un comité apruebe el texto.
Lo aceptado con un texto sin aprobar podría no servir.

## 12. Personas que no pueden consentir por sí mismas

- El consentimiento es de la **persona titular** (Ley arts. 2-IV y 8). Ser familiar o cuidador no autoriza a darlo por ella.
- Tener Parkinson, temblor o dificultad para escribir **no quita** la capacidad de decidir. Alguien puede leerle el texto y ayudarle con el
  celular, pero la decisión es suya.
- Por otra persona solo actúa su **representante legal** acreditado: instrumento público, carta poder ante dos testigos o declaración en
  persona (Regl. art. 89-II, previsto para derechos ARCO).
- **La regla está cambiando.** El CCF conserva la incapacidad y la tutela (arts. 23 y 450-II). El CNPCF dice que toda persona mayor de edad
  tiene capacidad jurídica plena, con apoyos si los quiere (arts. 445 y 446). Ese código entra en vigor por etapas, a más tardar el
  1 de abril de 2027. No pudimos confirmar su fecha en Puebla.
- La excepción de atención médica (Ley art. 9-VI) es para quien está sujeto a secreto profesional y presta atención. Tulipán no lo hace.
- En investigación, además del representante se pide la aceptación de la propia persona cuando su estado lo permita (RIS arts. 36 y 37).

**Propuesta para el piloto:** cada persona con Parkinson acepta por sí misma, con ayuda si la quiere. No se inscribe a quien no pueda
hacerlo, hasta que el abogado defina cómo acreditar la representación. Tampoco a menores de 18 años.

El modelo de datos permite una persona sin cuenta (`paciente.usuario_id` vacío). Con esta regla, **un acompañante no debe poder crear el
expediente de alguien que no ha aceptado**.

## 13. Promesas que la app debe cumplir

El aviso describe la versión 1.0. Publicarlo sin que esto funcione sería informar algo falso (Ley art. 6; Regl. art. 44).

| Promesa | Quién la cumple |
| --- | --- |
| Nada de salud se guarda antes de aceptar | 013 fase B |
| El integral se lee completo dentro de la app y en un sitio público | 013 fase B. Hoy "Leer aviso completo" no abre nada |
| Descargar datos, revocar y pedir cancelación desde la app | 013 fase B |
| La cancelación bloquea de inmediato a los acompañantes, también en su celular | 005a, 005c y 013 fase B |
| Las notificaciones no muestran medicamento ni la palabra Parkinson | 015 |
| Los reportes de errores no llevan datos de salud ni nombre | 017 |
| La exportación solo incluye a quien tiene consentimiento vigente | 007 |
| La llave del código se guarda aparte y solo sirve para retirar a quien deja de participar | 007 |
| Al retirar a un acompañante, su celular deja de tener los datos | 005c: la bajada deja de traer filas, pero falta borrar las que ya tenía |
| Queda registro de quién **anota o cambia** datos de salud | 005a. Registrar también las consultas sería mejor; hoy no está garantizado |
| Las cuentas sin uso se avisan y se bloquean | Sin spec |
| La anonimización corre solo en el servidor, vacía lo aprobado y queda en la bitácora | Sin spec. Se propone 005a o 013 fase B |
| Los respaldos están cifrados y se vencen | 005a. Falta definir cuánto se guardan |
| Se puede apagar el cálculo automático de patrones y puntajes | Sin spec. Mientras tanto se atiende por correo |

## 14. Fuentes

Consultadas el 30 de diciembre de 2026.

**Primarias**
- [Ley Federal de Protección de Datos Personales en Posesión de los Particulares](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf) y [su historial de reformas](https://www.diputados.gob.mx/LeyesBiblio/ref/lfpdppp.htm)
- [Reglamento de 2011](https://www.diputados.gob.mx/LeyesBiblio/regley/Reg_LFPDPPP.pdf) y [lista de reglamentos de leyes vigentes](https://www.diputados.gob.mx/LeyesBiblio/regla.htm)
- [Lineamientos del Aviso de Privacidad](https://sidof.segob.gob.mx/notas/docFuente/5284966)
- [Constitución](https://www.diputados.gob.mx/LeyesBiblio/pdf/CPEUM.pdf) · [Ley General de Salud](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGS.pdf) · [Reglamento en Materia de Investigación para la Salud](https://www.diputados.gob.mx/LeyesBiblio/regley/Reg_LGS_MIS.pdf)
- [NOM-012-SSA3-2012](https://dof.gob.mx/nota_detalle_popup.php?codigo=5284148)
- [Código Civil Federal](https://www.diputados.gob.mx/LeyesBiblio/pdf/CCF.pdf) · [Ley Federal de Procedimiento Administrativo](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPA.pdf) · [Código Nacional de Procedimientos Civiles y Familiares](https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPCF.pdf)

**De apoyo** (vistas solo como resultado de búsqueda; no sustentan ningún requisito)
- Sobre el reglamento pendiente: [Sharkit](https://sharkit.mx/nueva-lfpdppp-reglamento-pendiente/) y [Cosío](https://cosio.mx/publicaciones/guia-proteccion-datos-personales-mexico/)
- Estado de la NOM-012: [PLATIICA, Secretaría de Economía](https://platiica.economia.gob.mx/normalizacion/nom-012-ssa3-2012/)
