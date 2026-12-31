# Spec 005c — Sin internet y sincronización · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`). Cada tarea sigue TDD:
> prueba que falla → código → prueba que pasa → commit.

**Meta:** lo que se registra se guarda primero en el celular, se sube solo cuando hay conexión y baja lo que
registraron otros, sin que la persona haga nada.

**Arquitectura:** cada escritura del repositorio guarda la fila y su renglón en `cola_envio` en una sola transacción.
`sincronizar()` = revisar bloqueo → subir la cola → actualizar la cuenta y los vínculos → bajar por tabla y paciente.
Habla con la nube por la interfaz `NubeDatos` (Supabase en la app, memoria en las pruebas). Un `motor` decide cuándo.

**Tecnología:** SQLite (expo-sqlite / sql.js), `@supabase/supabase-js`, `expo-network`, Expo Router.

**Spec:** `specs/005c-sincronizacion/spec.md`. No hace falta migración en la nube: 005a ya trae todo.

## Decisiones (van en el PR)

1. **`cola_envio` lleva dos columnas más que el spec:** `usuario_id` (nunca se sube a nombre de otra cuenta en un
   celular compartido) y `paciente_id` (para vaciar solo lo de un paciente). El `id` es un entero creciente: es el orden.
2. **La marca "último visto" es por tabla y paciente**, no solo por tabla: al unirse a un paciente nuevo hay que
   bajar todo su historial, aunque la tabla ya estuviera al día para otro.
3. **Las transacciones se forman en fila** (`serializar`): la sincronización escribe en segundo plano y sin esto
   chocaría con el registro de una dosis ("cannot start a transaction within a transaction").
4. **Toda escritura va dentro de `db.transaccion`**; si no, podría caer dentro de una transacción ajena que se deshace.
5. **Bajar usa `ON CONFLICT DO UPDATE`**, no `insert or replace`: el segundo borra la fila y rompe las llaves foráneas.
6. **Sin sesión vigente no se sube nada:** la base respondería "sin permiso" y la cola se marcaría como rechazada. Si la
   sesión venció, Perfil ofrece "Volver a entrar" **sin vaciar** el celular.
7. **Retirado o paciente bloqueado:** si un paciente ya no llega en la cuenta, se vacían sus datos de ese celular.
8. **Contar "registros":** el aviso cuenta lo que la persona registró; las dosis programadas, horarios, respuestas y
   avisos viajan en la cola pero no se cuentan aparte.
9. **Base de la versión 6** (005b, sin cola): al pasar a la 7 se anota en la cola lo ya registrado y las dosis cambian
   su id viejo (`dos-…`) por el UUID v5.
10. **Renglones enviados** se borran a los 7 días: llevan datos de salud y ya no sirven. La cola es transporte, no
    registro clínico.
11. **Catálogo de referencia** (medicamento, instrumento, pregunta, opcion_respuesta, documento_legal): se bajan solo
    las filas que falten, para que un registro de otra versión de la app no quede sin su padre.

## Restricciones globales

- Texto ≥ 16 px (cuerpo 18), toques ≥ 56 px, toques simples, estado con ícono + texto. Español de México, "usted".
- La red nunca bloquea registrar una dosis ni un off. Pruebas con nube simulada o Supabase **local**; nunca el real.
- `creado_en` y `eliminado_en` viajan con zona (`…Z`); en SQLite se guardan en hora local sin zona.
- Traslape de la bajada: 10 s. Página: 500 filas. Espera tras registrar: 3 s. Periodo: 5 min. Espera creciente: 5 s × 2ⁿ, tope 5 min.

## Puntos de revisión (casos que el spec no nombra; cada uno con su prueba)

1. Registrar una dosis **mientras** la sincronización escribe → no falla ni se pierde (T1).
2. La respuesta del servidor se pierde a medio envío → se reenvía sin duplicar y sin aviso de error (T4).
3. Sesión vencida o sin red al renovar → la cola queda intacta, nada se marca como fallido (T6).
4. Cerrar sesión **durante** una bajada → nada se vuelve a escribir después de vaciar (T6).
5. Un registro cuyo autor o padre no está en el celular (cuenta bloqueada, medicamento nuevo) → se muestra igual (T5).

## Tareas

### T1 · Base local: versión 7, UUID v5 y transacciones en fila
Archivos: `src/lib/sha1.ts`, `src/lib/id.ts`, `src/data/db/serializar.ts`, `conexion*.ts`, `esquema/versiones.ts`, `repositorio/arranque.ts`; pruebas `tests/id.test.ts`, `tests/transacciones.test.ts`, `tests/arranque.test.ts`.
- `sha1(bytes: Uint8Array): Uint8Array` · `uuidV5(nombre, espacio): string` · `idDosis(horarioId, programada): string`
- `serializar(db: Db): Db` · tablas `cola_envio`, `estado_sincronizacion (tabla, paciente_id, ultimo_visto, completa_en)`
- [ ] Pruebas: vector conocido de UUID v5 (`www.example.com` en DNS → `2ed6657d-e927-568b-95e1-2665a8aea6a2`); misma dosis = mismo id; dos transacciones a la vez no chocan y una que falla no detiene la fila; versión 6 → 7 conserva registros y los anota.

### T2 · Cola en cada escritura
Archivos: `repositorio/cola.ts` (interno) y todos los que escriben; prueba `tests/cola.test.ts`.
- `registrarFila(db, usuarioId, tabla, fila)` · `cambiarFila(db, usuarioId, tabla, id, cambios)` · `escucharCola(fn)` · `resumenCola(db)` · `reintentarFallidos(db)`
- `asegurarDosis(db, pacienteId, desde, dias, usuarioId?)`: solo encola con `usuarioId` · `prepararDosis(db, usuarioId)`: todos los pacientes; encola si puede registrar
- [ ] Pruebas: cada escritura deja su renglón en orden padre → hijo; si la escritura falla no queda renglón; el de solo lectura no encola dosis; deshacer encola `eliminado_en` con zona.

### T3 · Vaciar el celular
Archivo `repositorio/vaciado.ts`; prueba `tests/vaciado.test.ts`.
- `vaciarDatos(db)` · `vaciarPaciente(db, pacienteId)` · `entrarConCuenta(db, cuenta)` (vacía si la base es de otra cuenta)
- [ ] Pruebas: tras vaciar, ninguna tabla de personas tiene filas y los catálogos siguen; vaciar un paciente no toca a otro.

### T4 · Subir
Archivos: `nube/tablas.ts`, `nube/datos.ts` (`NubeDatos`, `nubeSupabase(cliente)`), `nube/subir.ts`; `tests/nubeEnMemoria.ts`, `tests/subir.test.ts`.
- `subir(db, nube, usuarioId, seguir): Promise<'ok' | 'sin_internet' | 'temporal'>`
- [ ] Pruebas: orden; repetir no duplica; rechazo marca y sigue; error de red detiene y suma intento; 0 filas cambiadas = rechazo; rechazo de algo que ya está = enviado; no sube lo de otra cuenta.

### T5 · Bajar
Archivo `nube/bajar.ts`; prueba `tests/bajar.test.ts`.
- `bajar(db, nube, pacienteId, seguir, avanzar?): Promise<{ filas: number }>`
- [ ] Pruebas: trae lo del acompañante con autor y fuente; no pisa pendiente; páginas; autor sin nombre; dosis que cambió de id; vínculos.

### T6 · Sincronizar y motor
Archivos `nube/sincronizar.ts`, `nube/motor.ts`; pruebas `tests/sincronizar.test.ts`, `tests/motor.test.ts`.
- `sincronizar(db, nube, usuarioId, { seguir, avanzar }): Promise<Resultado>`; `Resultado.estado`: `ok | sin_internet | temporal | sin_sesion | bloqueada | cancelada`
- `crearMotor({ ejecutar }): { ahora, pronto, pausar, detener }`
- [ ] Pruebas: dos celulares; bloqueada vacía; retirado vacía; sesión vencida; detener a medio camino; un solo envío a la vez; espera creciente.

### T7 · Sesión, recordatorios y pantallas
`session/Sesion.tsx`, `notifications/recordatorios.ts`, `features/sincronizacion/texto.ts`, `registro/bajando.tsx`, Perfil, Hoy, Acompañantes, `errores.ts` (cuenta bloqueada, error de red de PostgREST).
- [ ] Pruebas de los textos (`tests/textoSincronizacion.test.ts`), de `errores` y de `siguientePaso`.

### T8 · Verificación
- [ ] Integración contra Supabase local (dos cuentas, dos bases), navegador sin conexión y capturas en `capturas/`.
- [ ] `typecheck`, `lint`, `test`, `supabase test db`; revisión de código; documentos, commit, push y PR.
