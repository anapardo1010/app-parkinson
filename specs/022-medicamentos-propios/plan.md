# Spec 022 — Medicamentos y especialidades propios · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Cada tarea sigue TDD: prueba que falla → código → prueba que
> pasa → commit.

**Meta:** que la persona pueda agregar cualquier medicamento o especialidad, buscándolo o escribiéndolo.

**Arquitectura:** `medicamento` guarda dos cosas: el catálogo general (`paciente_id` nulo) y lo que escribió cada
paciente (`paciente_id` con valor). Lo propio se crea en la misma transacción que su prescripción, viaja por la cola y
baja como tabla del paciente. Todo lo demás (recordatorios, tomas, adherencia) ya funciona por `medicamento_id`.

**Tecnología:** SQLite, Supabase (migración 0005), Expo Router. **Spec:** `specs/022-medicamentos-propios/spec.md`.

## Decisiones (van en el PR)

1. **"Otro igual" es mismo nombre y misma presentación** (sin acentos ni mayúsculas). "Aspirina 100 mg" y "Aspirina
   500 mg" son dos renglones: reutilizar solo por nombre mostraría una presentación que la persona no toma.
2. **El patrón de *off* cuenta solo medicamentos para el Parkinson.** Sin esto, una aspirina a las 8:00 se tomaría
   como "última toma" y falsearía lo que se le enseña al neurólogo.
3. **Una prescripción solo apunta al catálogo o a un medicamento del mismo paciente.** Lo exige un disparador, con el
   mismo código que una llave foránea (23503).
4. **El id de un medicamento propio tiene que ser UUID** (restricción): nadie puede ocupar un id `med-…` del catálogo.
5. **Sin `update` para la app:** lo escrito no se edita. Corregirlo es agregar otro.
6. **`cita` exige exactamente una** de las dos especialidades. Vaciar `especialidad_otra` con `''` (021) sigue siendo válido.
7. **Unidad nueva `parche`:** la rotigotina se usa en parche y no había cómo decirlo.
8. **Lo que ya toma no se puede elegir otra vez** (antes desaparecía): se ve marcado "Ya lo toma".

## Restricciones globales

- Texto ≥ 16 px (cuerpo 18), toques ≥ 56 px, toques simples, estado con ícono + texto. Español de México, "usted".
- Pruebas contra Supabase **local**. Catálogo **provisional** y con fuente; igual en la semilla y en la migración.

## Puntos de revisión (casos que el spec no nombra; cada uno con su prueba)

1. Con el teclado abierto, el primer toque en un resultado lo elige (no solo cierra el teclado) — T5, navegador.
2. Nombre con espacios de más, solo espacios, o muy largo → se limpia, se rechaza o se guarda completo — T2.
3. Dos pacientes en el celular de un acompañante: lo de uno no sale en la búsqueda del otro — T2.
4. Cerrar sesión o dejar de acompañar quita lo escrito, pero no el catálogo — T3.
5. La nube rechaza el medicamento (permiso retirado): se quita con su prescripción y horarios — T3.

## Tareas

### T1 · Nube: migración 0005
Archivos: `supabase/migrations/0005_medicamentos_propios.sql`; pruebas `supabase/tests/09_medicamentos.test.sql` (nueva) y 01, 03, 07 (citas de prueba con especialidad; `medicamento` en la bitácora).
- [ ] Pruebas: Ana crea el suyo; Beto (registra) sí; Carla (solo ver) lo ve y no crea; Dora, Elsa y Fabio no lo ven ni crean; nadie crea en el catálogo ni con id de texto; nadie cambia ni borra; prescripción con medicamento de otro paciente → 23503; cita sin especialidad o con las dos → 23514; catálogo marcado `es_parkinson`.

### T2 · Celular: versión 9, catálogo y repositorio
Archivos: `esquema/versiones.ts` (`COLUMNAS_V9`), `semilla/medicamentos.ts` (`MEDICAMENTOS`), `semilla/base.ts`, `semilla/catalogos.ts`, `repositorio/arranque.ts`, `repositorio/tratamiento.ts`, `repositorio/dosis.ts`, `repositorio/off.ts`, `features/tratamiento/buscar.ts`; pruebas `tests/medicamentos.test.ts`, `tests/buscar.test.ts`, `tests/arranque.test.ts`.
- `normalizar(t: string): string` · `buscarMedicamentos(lista, texto): MedicamentoCatalogo[]` · `mismoMedicamento(a, b): boolean`
- `catalogoMedicamentos(db, usuarioId, pacienteId): Promise<MedicamentoCatalogo[]>` con `{ id, nombre, comercial, presentacion, propio }`
- `agregarPrescripcion(db, u, p, { cantidad, unidad, horas } & ({ medicamentoId } | { otro: { nombre, presentacion } }))`
- `agregarCita(db, u, p, { especialidad: string | null, especialidadOtra?: string | null, … })`
- `DosisDetalle.esParkinson: 0 | 1` · `Tratamiento.esParkinson: 0 | 1`
- [ ] Pruebas: las del spec; catálogo idéntico en semilla y migración; versión 8 → 9 conserva datos, también si se cortó a la mitad.

### T3 · Sincronización y vaciado
Archivos: `nube/tablas.ts`, `nube/datos.ts`, `repositorio/cola.ts`, `repositorio/vaciado.ts`; pruebas `sincronizar`, `vaciado`, `tests/integracion.test.ts`.
- [ ] Pruebas: sin internet se agrega y al volver sube antes que la prescripción; llega al acompañante; rechazo en cascada; la bajada del catálogo no trae lo propio de nadie.

### T4 · Citas: "Otra especialidad"
Archivo `src/app/cita/nueva.tsx`. Médico y lugar no tienen límite (`text`, sin `maxLength`): se comprueba con una prueba.

### T5 · Pantalla "Agregar medicamento" y evolución
Archivos: `src/app/medicamento/nuevo.tsx`, `src/components/medicamento.tsx` (`BuscadorMedicamento`), `formulario.tsx` (`Campo.sinCorrector`), `ui.tsx` (toque con teclado abierto), `(tabs)/evolucion.tsx`.
- [ ] Navegador: buscar, elegir, "Otro", "Ya lo toma", cita con otra especialidad. Capturas en `capturas/`.

### T6 · Verificación y PR
- [ ] `typecheck`, `lint`, `test`, `supabase test db`, integración local, revisión de código, tablero, PR.
