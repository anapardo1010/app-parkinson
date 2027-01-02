# Spec 021 — Mis datos y privacidad: derechos ARCO, cancelación y anonimización

Estado: **pendiente** · Ola 3 · Depende de: 005c, 013 fase A · Paralelo con: 016, 017, 018

Base legal y plazos: `docs/legal/investigacion.md` (§7 ARCO, §9 cancelación) y `docs/legal/aviso-privacidad-integral.md`
§8–§11. La constitución §5 permite **una sola** excepción a "nunca borrar": la anonimización del servidor.
Lo que el abogado aún no confirma (plazo de bloqueo, duda 3; reactivación, duda 4) va como **configuración**, no
como número fijo en el código.

## Qué debe hacer

### En la app: Perfil → "Mis datos y privacidad"

1. **Acceso — "Descargar mis datos".** Arma en el celular un archivo legible (JSON y un PDF de lectura fácil) con
   todo lo de la persona: perfil, medicamentos, tomas, *off*, citas, cuestionarios, acompañantes y consentimientos.
   Se comparte con el menú del celular y no se guarda copia en la nube. Un acompañante descarga **solo sus propios
   datos de cuenta**, no los de salud de la persona.
2. **Rectificación.** Cada dato editable se corrige donde vive (nombre, año de nacimiento, estado…). Los registros
   clínicos no se editan: se deshacen y se agregan de nuevo (ya existe). La pantalla lo explica en una línea.
3. **Oposición.** Apagar en un lugar: avisos al acompañante, participación en investigación (cuando esté
   encendida, 013 fase B) y recordatorios. Cada cambio queda como registro de consentimiento (solo se agrega).
4. **Cancelación — "Cerrar mi cuenta y cancelar mis datos".**
   - Explica en frases cortas qué pasa: se bloquea de inmediato, nadie la ve, se conserva bloqueada el tiempo que
     pide la ley y después se anonimiza (texto del aviso integral §9).
   - Pide confirmar con un **código nuevo al correo** (no basta estar en sesión: el celular puede estar en otras
     manos).
   - Crea una `solicitud_arco` en la nube y llama a `bloquear_cuenta` **del lado del servidor** (función de
     Supabase con la llave del servidor; la app nunca la tiene). Después, el celular se vacía (005c).
   - Muestra el comprobante: folio, fecha y el plazo de bloqueo informado.
5. **Retirar el consentimiento de uso** lleva al mismo camino que la cancelación (aviso integral §10).

### En el servidor

6. **`solicitud_arco`** (tabla nueva): tipo (acceso, rectificación, cancelación, oposición), canal (app o correo),
   fechas de recibida, respondida y cumplida, y estado. Sin texto libre con datos de salud. Solo la ve la propia
   persona y el servidor. Sirve para probar que se cumplen los plazos (20 días hábiles para responder, 15 para
   cumplir). Documentar en `supabase/README.md` cómo el equipo atiende una solicitud que llega **por correo**.
7. **Anonimización** (función del servidor, nunca ejecutable desde la app): aplica campo por campo la tabla de
   `docs/legal/investigacion.md` §9.5, incluidos los campos que agregaron 022 (medicamento propio,
   `especialidad_otra`), 014 (`reporte_contacto.comentario`) y 006
   (`nota_consulta.texto`, las notas para el médico):
   vaciar nombre, correo, estado, notas y textos libres (también en `auth.users`); año de nacimiento a rango de 5
   años; fechas a relativas (día 1, día 2…) conservando hora y orden, sin guardar el punto de partida; ids de dosis
   nuevos al azar; marcas del sistema y bitácora. No borra filas ni registros clínicos. Queda en la bitácora sin
   los valores anteriores. Si el abogado pide más campos, se agregan.
8. **Cuándo corre:** una tarea programada diaria busca cuentas cuyo bloqueo venció (plazo configurable; propuesta
   5 años) y las anonimiza. **Cuentas sin uso:** a los 2 años sin abrir la app se avisa por correo; a los 30 días
   sin respuesta se bloquea como una cancelación. Los dos plazos son configuración.
9. **Reactivación** (duda 4 del abogado): dejar la función preparada pero **apagada** hasta su respuesta.

## Pruebas

- [ ] La descarga contiene todo lo de la persona y nada de otras; funciona sin internet.
- [ ] Cancelar sin el código del correo no bloquea; con el código, la cuenta queda bloqueada, el celular vacío y el
      acompañante ya no la ve.
- [ ] La app no puede llamar a `bloquear_cuenta` ni a la anonimización (prueba de permisos en `supabase/tests`).
- [ ] Anonimización en una base de prueba con datos ficticios: ningún campo de la lista conserva su valor; tomas,
      *off* y puntajes siguen, con el mismo orden y hora del día; no hay forma de recuperar la fecha real desde los
      ids de dosis.
- [ ] La tarea diaria solo toca cuentas con bloqueo vencido.
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Representantes legales (duda 5 del abogado), borrado físico (solo si el abogado lo exige; cambia la constitución).
