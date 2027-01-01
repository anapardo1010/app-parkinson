# Spec 022 — Medicamentos y especialidades propios

Estado: **implementado** (falta aplicar la migración 0005 al proyecto real y oír el recordatorio en un celular) · Ola 2 · Depende de: 005c · Paralelo con: 014, 020 (no con 002: los dos tocan el esquema
local al mismo tiempo; ver `docs/agentes.md` §3)

Observación de la prueba en Android (31 dic 2026): "Si tomo otro medicamento para otro padecimiento, por ejemplo
aspirina, no puedo agregarlo." Hoy solo hay 6 medicamentos y, al agregarlos todos, la pantalla dice "Ya agregó todos
los medicamentos de la lista". Lo mismo con las especialidades de las citas.

## Qué debe hacer

1. **Catálogo ampliado de Parkinson.** Los medicamentos antiparkinsonianos que se usan en México, con nombre
   genérico, nombres comerciales y presentaciones comunes (incluidas las combinaciones, p. ej. levodopa/carbidopa/
   entacapona, y las de liberación prolongada). Fuente: registros de COFEPRIS o el Cuadro Básico y Catálogo de
   Medicamentos del sector salud, citada en el archivo. **Provisional** hasta que un especialista lo revise.
   Cada presentación es su propio renglón (la persona elige la que toma).
2. **Buscar en vez de recorrer una lista.** Campo de búsqueda grande ("Escriba el nombre") que encuentra por
   genérico o comercial, sin acentos ni mayúsculas. Los resultados aparecen mientras escribe, en renglones de 56 px.
3. **"Otro medicamento"** siempre visible al final de los resultados (y cuando no hay resultados):
   - Nombre (obligatorio, texto libre: "Aspirina") y presentación (opcional: "100 mg").
   - Después sigue igual que uno del catálogo: cantidad, unidad y horas.
   - Se pregunta "¿Es para el Parkinson?" (Sí / No / No sé). Solo con "Sí" cuenta en el patrón del off. Si lo escrito
     ya está en el catálogo, se usa el del catálogo.
   - Se guarda **ligado al paciente**, no al catálogo general: nadie más lo ve.
   - Si el mismo paciente ya escribió ese nombre antes, se reutiliza (no crea otro igual).
4. **Medicamentos que no son de Parkinson:** los de "Otro" para otro padecimiento entran a recordatorios, tomas y adherencia igual que
   los demás. En el resumen (006) y la evolución se pueden distinguir ("Para el Parkinson" / "Otros").
5. **Citas:** la especialidad se elige de la lista **o** con "Otra especialidad" (texto libre: "Cardiología").
   El médico y el lugar ya son texto libre; revisar que no tengan límite de caracteres que corte nombres normales.
6. **Lo que ya se agregó** aparece marcado ("Ya lo toma") en la búsqueda, en lugar de desaparecer.

## Datos

- Migración nueva en Supabase (siguiente número libre) y versión nueva del esquema local:
  - `medicamento`: columna `paciente_id uuid null` (null = catálogo general; con valor = propio de ese paciente)
    y `es_parkinson boolean`. RLS: el catálogo general lo ven todos con sesión; los propios, solo quien
    `puede_ver(paciente_id)`; los crea quien `puede_registrar(paciente_id)`. Sin `delete`.
  - `cita`: `especialidad_codigo` pasa a opcional y se agrega `especialidad_otra text`; una restricción exige una
    de las dos.
  - El id de un medicamento propio es un UUID (los del catálogo siguen como texto `med-…`).
- Sincronización (005c): `medicamento` propio sube y baja como tabla del paciente (antes que `prescripcion`).
- **Investigación (007):** lo escrito a mano es texto libre y puede llevar nombres. La exportación lo trata aparte
  (p. ej. solo "otro medicamento" sin el texto). Dejarlo anotado en el spec 007.
- **Anonimización (021):** agregar `medicamento.nombre_generico/presentacion` de los propios y
  `cita.especialidad_otra` a la lista de campos que se vacían (`docs/legal/investigacion.md` §9.5). Anotarlo
  en el PR; no editar ese documento.

## Pruebas

- [x] Buscar "sinemet", "levodopa" y "LEVODOPA" encuentra lo mismo; "aspirina" no existe y ofrece "Otro".
- [ ] Agregar "Aspirina 100 mg" a las 8:00: suena el recordatorio y cuenta en la adherencia. (La adherencia y el
      registro desde el recordatorio tienen prueba; que suene falta comprobarlo en un celular.)
- [x] Otro paciente no ve la "Aspirina" del primero (prueba de RLS en `supabase/tests`).
- [x] Un acompañante con permiso de registrar puede agregarla; uno de solo ver, no.
- [x] Cita con "Otra especialidad: Cardiología" se guarda, sincroniza y se muestra.
- [x] Sin internet: agregar un medicamento propio y verlo subir al reconectar.
- [x] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Interacciones entre medicamentos, fotos de la caja, lectura de recetas. La app no recomienda dosis.
