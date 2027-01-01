# Spec 018a — APK de prueba · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`). Prueba que falla → código →
> prueba que pasa → commit.

**Meta:** un APK de Tulipán que se instala desde un enlace y cuyos recordatorios suenan a tiempo.

**Arquitectura:** EAS Build con versión remota. Las notificaciones se separan en tres archivos: programar
(`recordatorios.ts`), pedir permisos con explicación (`permisos.ts`) y atender la respuesta (`respuesta.ts`).

**Tecnología:** Expo SDK 58, expo-notifications 58.1, eas-cli 28. **Spec:** `specs/018a-apk-prueba/spec.md`.

## Decisiones (van en el PR)

1. **`SCHEDULE_EXACT_ALARM`, no `USE_EXACT_ALARM`.** Sin alarma exacta, Android 12+ entrega "normalmente dentro de una
   hora", y más tarde con ahorro de batería o Doze. Android 14+ la niega al instalar: la persona la activa en una
   pantalla de ajustes. `USE_EXACT_ALARM` se concede sola, pero Google Play la reserva a alarmas y calendarios.
2. **`delivery: 'alarmClock'`** en las dosis y en "Recordarme en 15 minutos": el sistema no la mueve. Efecto visible: el
   ícono de alarma y la hora de la próxima, sin decir de qué es. El aviso de *off* va con `bestEffort`.
3. **Primero se programa y después se pide la puntualidad**: si la persona no vuelve de ajustes, ya hay recordatorios.
4. **"Tomada" y "Recordarme en 15 minutos" abren la app.** Con la app cerrada por completo, una acción que no la abre se
   pierde en silencio y la toma no queda registrada. Cambia lo que decía el 001.
5. **La toma se anota en el día del aviso**, no en el día en que se toca: un aviso de las 22:00 tocado a las 00:10 es de ayer.
6. **Al abrir se vuelven a armar los recordatorios**: algunos celulares borran las alarmas al cerrar la app a la fuerza.
   Se saltan los de la última hora, porque uno atrasado podría estar por sonar.
7. **Botón "Probar un recordatorio"** (3 minutos): el formulario solo ofrece horas pares y la lista de prueba pide 3 minutos.
8. **`expo-asset`** (lo exige expo-audio fuera de Expo Go) y **`expo-dev-client`** (lo exige el perfil `development`).

9. **La sincronización nunca espera una pregunta** (salió de la revisión): programa lo que puede y ofrece los permisos
   aparte. Un diálogo sin contestar detenía la sincronización y el cierre de sesión.
10. **Al registrar la toma se quita el aviso y su pospuesto**, y si falta la dosis de ese día se crea antes de
    registrar. Un aviso que sigue a la vista invita a tomarla dos veces.
11. **El interruptor de Perfil ahora dice la verdad**: muestra si hay recordatorios y al apagarlo los quita. Vuelven si se
    agrega un medicamento o si cambian los horarios desde otro celular.

## Restricciones globales

- Texto de 16 px o más, zonas de 56 px o más, estados con ícono y texto. Trato de "usted".
- Las notificaciones no nombran el medicamento. Todo funciona sin internet.
- Ninguna llave en el repositorio; en EAS solo la publicable.

## Foco de revisión

1. App cerrada → "Tomada": espera a que abra la base y registra una sola vez.
2. Aviso tocado después de medianoche: se anota en el día anterior.
3. Permiso negado, "Ahora no" o puntualidad negada: el medicamento se guarda y los recordatorios siguen (aproximados).
4. Quien solo puede ver, o cerró sesión: la respuesta no registra nada.
5. Guardar y sincronizar a la vez: no hay recordatorios dobles (identificador fijo por persona y hora).

## Tareas

### 1. Compilación
Archivos: `eas.json`, `app.json`, `package.json`, `tests/compilacion.test.ts`.
- [x] Prueba: `preview` = `{distribution:'internal', environment:'preview', autoIncrement:true, android:{buildType:'apk'}}`;
      `development` con `developmentClient` y `environment:'development'`; `cli.appVersionSource:'remote'`; `app.json` pide
      `SCHEDULE_EXACT_ALARM` y no `USE_EXACT_ALARM`; ningún `sb_secret_`/`service_role` en `eas.json`.
- [x] Escribir la configuración. Ícono de notificación blanco (`notification-icon.png`, 96 px) desde `generar-iconos.mjs`.

### 2. Permisos y programación
Archivos: `src/notifications/permisos.ts`, `recordatorios.ts`, `src/lib/avisar.ts`, `tests/recordatorios.test.ts`.
- `preguntar(titulo, mensaje, aceptar, rechazar): Promise<boolean>`
- `estadoAvisos(): Promise<{avisos: boolean; aTiempo: boolean}>`, `pedirAvisos(): Promise<boolean>`,
  `pedirPuntualidad(): Promise<boolean>` (cierto solo si se acaba de conceder)
- `programarRecordatorios(pacienteId, horas, puntualidad?: boolean): Promise<boolean>`, `rearmarRecordatorios(ahora?: Date)`,
  `programarPrueba(): Promise<boolean>`; canales `CANAL_DOSIS` y `CANAL_OFF`.
- [x] Pruebas: canales con importancia alta; cada recordatorio con canal, `alarmClock` e id fijo; explicación antes del
      permiso; "Ahora no" no llama al sistema; se reprograma al conceder puntualidad; rearmar salta la última hora.

### 3. Respuesta a la notificación
Archivos: `src/notifications/respuesta.ts`, `src/app/_layout.tsx`, `tests/respuesta.test.ts`.
- `fechaDeLaDosis(momento: Date, hora: string): string`
- `atenderRespuesta(db, contexto, respuesta): Promise<'registrada' | 'pospuesta' | 'abrir' | 'nada'>`
- [x] Pruebas con la base en memoria: registra la del día, la de ayer tras medianoche, no duplica, solo ver no registra.

### 4. Pantallas
Archivos: `src/app/recordatorios.tsx`, `src/app/(tabs)/perfil.tsx`, `src/app/medicamento/nuevo.tsx`, `src/session/Sesion.tsx`.
- [x] Perfil: fila "Si los recordatorios no suenan…". La puntualidad se pide solo con el primer horario. Revisar en navegador.

### 5. Documentos
- [x] `docs/instalar-apk.md`, "Probar en Android" en `docs/agentes.md`, README, 001, tablero y spec.

### 6. Verificación
- [x] `typecheck`, `lint`, `test`, `expo-doctor`, manifiesto con `expo config --type introspect`, `expo export -p android`.
