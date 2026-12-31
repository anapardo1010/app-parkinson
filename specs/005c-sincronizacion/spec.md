# Spec 005c — Sin internet y sincronización

Estado: **implementado** (PR) · falta la prueba manual en un Android · Ola 1 · Depende de: 005a y 005b · Bloquea: ola 2

Parte de `docs/mvp-1.0.md`. Constitución §6: recordatorios y registro de dosis **nunca** esperan a la red.

## Idea

El celular guarda **primero en su base local** (SQLite, como hoy) y la pantalla siempre lee de ahí. Lo que se
registra se anota en una **cola de envío**; cuando hay conexión, la cola sube a Supabase y después se **bajan**
los cambios que hicieron otros (por ejemplo, el acompañante registró una toma desde su celular).

Como los registros clínicos **solo se agregan** (constitución §5), casi nunca hay conflictos: dos personas
registrando a la vez producen dos filas, no una pelea por la misma fila.

## Qué debe hacer

1. **Cola de envío** (tabla local `cola_envio`): `id`, `tabla`, `registro_id`, `operacion` (`insertar` | `actualizar`),
   `carga` (JSON con las columnas), `intentos`, `ultimo_error`, `creado_en`, `enviado_en`, `fallido_en`.
   Cada escritura del repositorio (`src/data/repositorio/*`) agrega su renglón a la cola **en la misma transacción**
   que el dato. Las pantallas no saben que existe la cola.
2. **Subida** (`src/data/nube/subir.ts`): en orden de creación (los padres antes que los hijos).
   - `insertar` = `insert … on conflict (id) do nothing` → reenviar dos veces no duplica.
   - `actualizar` = solo las columnas permitidas por 005a (p. ej. `eliminado_en`, perfil, horarios).
   - Error de red → reintentar después, con espera creciente.
   - Rechazo de la base (p. ej. permiso retirado) → marcar `fallido_en`, guardar el motivo, **no bloquear el resto
     de la cola**, y mostrar un aviso claro en Perfil.
3. **Bajada** (`src/data/nube/bajar.ts`): por tabla, filas con `actualizado_en` mayor al último visto (guardado en
   la tabla local `estado_sincronizacion`), con una ventana de traslape de unos segundos y escritura idempotente
   (`insert or replace` por `id`). RLS (005a) ya filtra a lo que la persona puede ver.
   - Si un registro tiene cambios locales todavía en la cola, la bajada **no lo pisa** hasta que se suba.
   - `registrado_por` y `fuente` que calculó la base reemplazan los provisionales del celular.
4. **Cuándo sincroniza:** al abrir la app, al volver a primer plano, al recuperar conexión, unos segundos después de
   cada registro y cada pocos minutos con la app abierta. Revisar en la documentación de Expo SDK 58 cómo detectar
   la conexión (p. ej. `expo-network`).
5. **Identificadores que deben coincidir entre celulares:** las dosis programadas se generan en cada celular a partir
   de los horarios. Hoy su id es `dos-<horario>-<fecha>` para que dos celulares produzcan el mismo. Con Supabase
   (ids `uuid`) se usa **UUID v5** derivado de `horario_toma_id` + `fecha_hora_programada` (función en `src/lib/id.ts`),
   y la base tiene restricción única en esa pareja. Revisar si otra tabla tiene el mismo caso.
   Ese id **revela la fecha**: la anonimización (021) lo reemplaza por uno al azar en el servidor. La bajada debe
   tolerar que un id cambie (no aplica a cuentas activas, pero el código no debe suponer que es eterno).
6. **Primer ingreso en otro celular** ("Ya tengo cuenta", 005b): bajada completa con pantalla de espera
   ("Bajando sus datos…", con avance en texto). Después se reprograman los recordatorios locales.
7. **Acompañantes desde otro celular** (pendiente del 005b): la lista de acompañantes de la paciente debe salir
   de la bajada (`vinculo_acompanante`), no solo de lo guardado en su teléfono. Así ve y puede retirar a quien se
   unió desde otro celular. **Bloquea el piloto.**
8. **Cuenta bloqueada** (cancelación, 013): si la base indica que la cuenta está bloqueada, la app deja de
   sincronizar, vacía los datos de salud del celular y muestra un mensaje claro.
9. **Cerrar sesión:** si la cola tiene pendientes, avisar ("Hay 3 registros sin enviar. Conéctese a internet antes de
   salir") y ofrecer esperar o salir de todos modos. Al salir, **vaciar los datos de salud del celular** para que otra
   persona que entre en ese teléfono no los vea.
10. **Indicador** (con ícono y texto, nunca solo color):
   - Perfil: "Todo guardado · hace 2 minutos" / "3 registros por enviar" / "1 registro no se pudo guardar".
   - Hoy: nada si todo va bien; un aviso discreto solo si hay pendientes de más de 24 horas.
11. **Recordatorios:** siguen siendo locales (`src/notifications/`). Si la bajada cambia horarios, se reprograman.

## Reglas

| Regla | Valor |
| --- | --- |
| Fuente de la pantalla | Siempre la base local |
| Escritura | Local primero; la red nunca bloquea registrar una dosis ni un off |
| Reintentos | Idempotentes (mismo `id`); nunca duplican |
| Conflictos | Registros clínicos: no hay (solo se agregan). Editables: gana el último guardado en la base, salvo que haya cambio local pendiente |
| Datos en el celular | Solo de la persona que inició sesión (y de quien acompaña); se vacían al salir |

## Pruebas (con una "nube" simulada en memoria que implementa la misma interfaz)

- [x] Registrar sin conexión → se ve al instante; al volver la conexión se sube en orden.
- [x] Subir dos veces el mismo renglón no duplica.
- [x] Un rechazo por permiso marca el renglón como fallido y el resto de la cola sigue.
- [x] "Quitar de este celular" descarta lo rechazado, con confirmación: marca `eliminado_en` en el registro y `descartado_en`
      en la cola. No se borra, no se muestra y no se reintenta.
- [x] La bajada trae lo que registró el acompañante y no pisa un cambio local pendiente.
- [x] Dos "celulares" generan las dosis del mismo día con el mismo id (UUID v5).
- [x] Cerrar sesión vacía los datos de salud locales; con pendientes, avisa antes.
- [x] Prueba manual en el navegador: sin red → registrar → con red (capturas en `capturas/`).
- [ ] Prueba manual en un Android: modo avión → registrar → quitar modo avión.
- [x] `npm run typecheck`, `npm run lint`, `npm test` pasan.

## Fuera de alcance

Avisos push al acompañante (015: el aviso lo crea la base al recibir un off), cifrado de la base local (se evalúa
para tiendas), exportación (007).
