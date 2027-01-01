# Spec 014 — Directorio de apoyo (Puebla) · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [x]`). Prueba que falla → código →
> prueba que pasa → commit.

**Meta:** un directorio real de Puebla, que funciona sin internet, con selector de estado y reporte de datos incorrectos.

**Arquitectura:** los contactos viven en la semilla local y en una migración de Supabase, y los cambios bajan con la
sincronización. Los reportes usan la cola de envío. Los enlaces (llamar, mapa) son funciones puras y probadas.

**Tecnología:** SQLite, Supabase (Postgres, pgTAP), Expo Router, `Linking`. **Spec:** `specs/014-directorio/spec.md`.

## Decisiones (van en el PR)

1. **Columna nueva `direccion`** en `contacto_directorio`: la tabla no la tenía y "Cómo llegar" la necesita.
2. **Categoría nueva `rehabilitacion`.** La pantalla solo ofrece filtros que tengan contactos en ese estado.
3. **El directorio sí actualiza filas al bajar.** Las demás tablas de referencia solo agregan lo que falta; así un
   contacto corregido, publicado o retirado nunca llegaría a un celular que ya lo tiene. Para **retirar** uno se usa
   `eliminado_en`: si solo se despublica, la nube deja de mandarlo y el celular no se entera.
4. **`reporte_contacto.contacto_id` puede ir vacío, con `estado_codigo`:** es el aviso "conozco un lugar en este estado".
5. **Un reporte se puede deshacer** (constitución §2): la nube acepta cambiar solo su `eliminado_en`.
6. **Nada dice "verificado" sin fecha.** Los 5 del equipo se publican con `verificado_en` vacío y la pantalla lo dice.
7. **Teléfonos con extensión:** se marca el número y la extensión queda a la vista.

## Restricciones globales

- Texto de 16 px o más (18 en cuerpo), toques de 56 px o más, toques simples, estado con ícono y texto, "usted".
- Solo fuentes oficiales. Lo que no está en una fuente queda vacío. Ningún nombre de persona en los datos.
- Supabase: instancia aparte (`tulipan014`, puertos 553xx) desde una copia temporal. Nunca la compartida ni la real.
- La migración se aplica al proyecto real **antes** de repartir una app con este cambio.

## Foco de revisión

1. Celular ya instalado, versión 9 o anterior: los ficticios desaparecen sin borrarse y los reales aparecen (T1).
2. Un contacto corregido o retirado en la nube llega al celular (T2).
3. Cerrar la app a medio cambio de versión: al abrir otra vez termina sin error (T1).
4. Paciente sin estado en su perfil: empieza en Puebla (T3).
5. Celular sin app de teléfono o de mapas: se muestra el dato en vez de no hacer nada (T4).

## Tareas

### T1 · Base local versión 10 y contactos reales
Archivos: `src/data/esquema/versiones.ts`, `esquema/index.ts`, `repositorio/arranque.ts`, `semilla/directorio.ts`, `semilla/base.ts`,
`semilla/catalogos.ts`; pruebas `tests/directorio.test.ts`, `tests/arranque.test.ts`.
- `ESQUEMA_V10`: `contacto_directorio.direccion`; `reporte_contacto` se rehace con `contacto_id` opcional, `estado_codigo` y
  `CHECK (contacto_id IS NOT NULL OR estado_codigo IS NOT NULL)`, en una transacción.
- `CONTACTOS: ContactoSemilla[]` · `sembrarDirectorio(db): Promise<void>`
- [x] Pruebas: base nueva con 5 publicados y 10 revisados; de la 9 a la 10 los `dir-1..4` quedan con `eliminado_en` y un
      reporte previo se conserva; repetir no duplica.

### T2 · Migración 0006 y sincronización
Archivos: `supabase/migrations/0006_directorio.sql`, `supabase/tests/06,07,08,10`, `src/data/nube/tablas.ts`, `bajar.ts`, `repositorio/cola.ts`.
- `TablaBajada.actualiza?: boolean`; `contacto_directorio` lo lleva en `true`.
- [x] Pruebas: las migraciones dan los mismos contactos que la semilla; un contacto cambiado o retirado en la nube cambia en el
      celular; pgTAP: se publican 5, no se ven los revisados, el reporte sin contacto pide estado, solo su autor lo deshace.

### T3 · Repositorio
Archivo: `src/data/repositorio/directorio.ts` (sale de `contenido.ts`).
- `contactosDirectorio(db, estado)` · `estadosDirectorio(db)` · `estadoInicialDirectorio(db, usuarioId, pacienteId)`
- `reportarContacto(db, usuarioId, contactoId, comentario): Promise<string>` · `sugerirContacto(db, usuarioId, estado, comentario): Promise<string>` ·
  `deshacerReporte(db, usuarioId, reporteId)`
- [x] Pruebas: solo publicados; Puebla primero y 32 estados; estado del perfil o PUE, con permiso; reporte sin comentario;
      reporte sin red que sube al reconectar; nadie deshace el de otro.

### T4 · Pantalla
Archivos: `src/features/directorio/enlaces.ts`, `src/components/directorio.tsx`, `src/components/Icono.tsx`, `src/app/directorio.tsx`.
- `enlaceLlamar(telefono)` · `enlaceMapa(nombre, direccion, so)` · `textoVerificado(verificadoEn)`
- [x] Pruebas de las funciones; revisión en el navegador con capturas.

### T5 · Documentos y cierre
- [x] `fuentes.md`, `verificar.md`, `supabase/README.md` (leer reportes y publicar un contacto), tablero y casillas del spec.
- [x] Typecheck, lint, pruebas, pgTAP e integración en la instancia aparte; revisión de código; PR.
