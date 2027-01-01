# Spec 014 — Fuentes del directorio

Consultadas el 31 de diciembre de 2026. Solo sitios de la propia institución o del gobierno. Lo que la fuente no dice
quedó vacío en la app. "Publicado" = se ve en la app. "Revisado" = guardado, no se ve hasta confirmarlo por teléfono.

## Diferencias que hay que resolver

- **Casa del Abue: el teléfono del equipo (222 242 2515) no aparece en ninguna página oficial.** El DIF y la Ventanilla
  del estado publican **222 242 3145**. Se dejó el del equipo como número principal, como pide el spec, y el del DIF en la
  descripción. Llamar a los dos y corregir.
- **CHRISTUS MUGUERZA:** su sitio no permite la lectura automática. La dirección se tomó del resultado de búsqueda que
  cita esa página; conviene abrirla a mano. El teléfono sí coincide con el directorio de UPAEP.
- **Ningún contacto publicado tiene fecha de verificación:** nadie ha llamado. La app dice "Falta confirmar por teléfono".

## Publicados (los 5 del equipo)

### Casa del Abue · `dir-pue-casa-abue`
- Teléfono 222 242 2515: lo dio el equipo.
- Dirección "Calle 11 Norte 1810, Col. El Tamborcito, Puebla", horario y teléfono 222 242 3145: Ventanilla Digital del estado, https://ventanilla.puebla.gob.mx/web/fichaAsunto.do?opcion=0&asas_ide_asu=2094
- Servicios: https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue (ahí el horario es de 8:00 a 17:00).
- Otra página del DIF pone el número 1818 y la colonia Santa Anita: https://difestatal.puebla.gob.mx/quienes-somos

### Hospital Ángeles Puebla · `dir-pue-angeles`
- Teléfono 222 303 6600, atención las 24 horas (del hospital, no de la consulta), neurología y dirección "Av. Kepler 2143, Reserva Territorial Atlixcáyotl, 72190 Puebla": https://hospitalangeles.com/puebla

### Hospital Puebla · `dir-pue-hospital-puebla`
- Teléfono 222 594 0600 (conmutador) y dirección "Privada de las Ramblas 4, Desarrollo Atlixcáyotl, 72197 Puebla": pie de página de https://www.hospitalpuebla.com.mx/

### CHRISTUS MUGUERZA Hospital UPAEP · `dir-pue-christus-upaep`
- Teléfono 222 229 8100: lo dio el equipo y coincide con https://upaep.mx/directorio-express
- Dirección "Av. 5 Poniente 715, Centro, 72000 Puebla": https://christusmuguerza.com.mx/hospital-upaep/ (ver la nota de arriba).

### Clínica Médica UPAEP · `dir-pue-clinica-upaep`
- Teléfono "222 309 9435, ext. 7794" (citas de especialidad), neurología y geriatría: https://upaep.mx/csi/clinica-medica
- La página no da dirección ni horario.

## Revisados (no se ven en la app)

### Casa del Abue Sur · `dir-pue-casa-abue-sur`
- Teléfono 222 622 8971, horario y dirección "103 Poniente 1559, Col. Torres Mayorazgo, 72480 Puebla": https://ventanilla.puebla.gob.mx/web/fichaAsunto.do?opcion=0&asas_ide_asu=2094
- Servicios: https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue-sur

### Centro de Rehabilitación y Educación Especial (CREE) · `dir-pue-cree`
- Teléfono 222 216 0021 (también 222 216 0028), horario, servicios y dirección "Carretera a La Calera s/n, Col. Lomas de San Miguel, 72573 Puebla": https://difestatal.puebla.gob.mx/centro-de-atencion/cree
- Otra página del DIF dice Avenida 5 de Mayo s/n y horario de 8 a 18 horas: https://difestatal.puebla.gob.mx/quienes-somos

### Clínica de Fisioterapia UPAEP · `dir-pue-fisioterapia-upaep`
- Teléfono "222 309 9435, opción 1" y especialidades: https://upaep.mx/csi/fisioterapia

### Clínica de Psicología UPAEP · `dir-pue-psicologia-upaep`
- Teléfono "222 309 9435, opción 4" y servicios: https://upaep.mx/csi/desarrollo-psicologico

### Hospital Psiquiátrico Dr. Rafael Serrano · `dir-pue-psiquiatrico-serrano`
- Teléfono 222 216 1399, horario de psiquiatría y dirección "Km 7.5 Carretera a Valsequillo, 72960 Puebla": Secretaría de Salud de Puebla, https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud
- Mismo teléfono en el directorio federal: https://www.gob.mx/cms/uploads/attachment/file/646095/psiquiatricos.pdf

### Hospital General Dr. Eduardo Vázquez N. · `dir-pue-hg-sur`
- Teléfono 222 623 1000, servicios y dirección "Antiguo Camino a Guadalupe Hidalgo 11430, 72490 Puebla": https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud
- No aparece neurología en sus servicios: hay que preguntarlo.

### Hospital General de la Zona Norte · `dir-pue-hg-norte`
- Teléfono 222 367 9284, servicios y dirección "88 Poniente y 9 Norte s/n, Unidad Habitacional San Pedro, 72430 Puebla": https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud
- No aparece neurología en sus servicios: hay que preguntarlo.

### Hospital Universitario de Puebla (BUAP) · `dir-pue-universitario-buap`
- Teléfono "222 229 5500, ext. 6000" y dirección "25 Poniente 1301, Col. Volcanes, 72410 Puebla": https://www.buap.mx/content/hospital-universitario

### IMSS, Hospital de Especialidades de Puebla · `dir-pue-imss-especialidades`
- Dirección "Calle 2 Norte 2004, Centro, 72000 Puebla" (aparece como HES CMN Puebla): https://www.imss.gob.mx/directorio?dom_estado=Puebla&direcciongeo=Puebla&page=1
- El IMSS no publica su teléfono ("N/D").

### ISSSTE, Hospital Regional Puebla · `dir-pue-issste-regional`
- Teléfono 222 245 6950 y dirección "Av. 14 Sur 4336, Jardines de San Manuel, 72570 Puebla": https://www.gob.mx/cms/uploads/attachment/file/178094/DIRECTORIO_DE_CLINICAS_DEL_ISSSTE.pdf (documento de hace varios años).

## Números fijos de la pantalla

- **911**, emergencias: https://ss.puebla.gob.mx/emergencias
- **Línea de la Vida, 800 911 2000**, salud mental, gratuita y confidencial, las 24 horas, los 365 días: Secretaría de Salud federal, https://www.gob.mx/lineadelavida y https://www.gob.mx/lineadelavida/articulos/autocuidado-explicado-con-ternurines (26 de octubre de 2026).

## Lo que se buscó y no se agregó

- **Asociación de Parkinson en Puebla:** solo hay notas de prensa de 2020 y un directorio antiguo de una asociación nacional
  con datos de contacto de una persona. Ninguna es fuente oficial vigente. El equipo puede buscarla directamente.
- **Línea estatal de apoyo psicológico:** la Secretaría de Salud lista "Apoyo Psicológico en Urgencias y Desastres", que no es
  una línea de crisis para cualquier persona. Se usa la Línea de la Vida.
- **ISSSTEP:** sus páginas dan dos direcciones distintas para el hospital. Queda fuera hasta aclararlo.
