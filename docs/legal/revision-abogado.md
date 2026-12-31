# Puntos para revisión del abogado

Versión 0.1 · 30 de diciembre de 2026
**Provisional: pendiente de revisión legal**

Tulipán es una app para personas con Parkinson y sus acompañantes, parte de una investigación doctoral en México. Habrá un piloto con datos
reales. Pedimos confirmar o corregir lo siguiente **antes del piloto**. El detalle y los artículos están en
[investigacion.md](investigacion.md).

## 1. Datos que faltan

El repositorio es público. El domicilio y el correo del aviso serán visibles; conviene que no sean los personales.

| Dato | Dónde se usa | Quién lo da |
| --- | --- | --- |
| [PENDIENTE: domicilio completo del responsable] | Avisos y términos | Responsable |
| [PENDIENTE: correo para solicitudes ARCO] | Todos | Responsable |
| [PENDIENTE: persona encargada de datos personales] | Aviso integral | Responsable |
| [PENDIENTE: nombre de la institución, si la hay] | Aviso integral e investigación | Responsable |
| [PENDIENTE: sitio público del aviso integral] | Avisos | Equipo |
| [PENDIENTE: servicio de reporte de errores] | Aviso integral | Equipo (spec 017) |
| [PENDIENTE: servicios de respaldo] | Aviso integral | Equipo (spec 005a) |
| [PENDIENTE: confirmar plazo de inactividad] | Aviso integral | Abogado (duda 23) |
| [PENDIENTE: confirmar plazo de bloqueo] | Aviso integral | Abogado (duda 3) |
| [PENDIENTE: tribunales competentes] | Términos | Abogado |
| [PENDIENTE: título y objetivo del estudio] | Investigación | Investigador principal |
| [PENDIENTE: investigador principal] | Investigación | Equipo |
| [PENDIENTE: comité de ética y número de aprobación] | Investigación | Comité |
| [PENDIENTE: contacto del comité de ética] | Investigación | Comité |

## 2. Dudas que pueden cambiar la app

| # | Duda concreta | Qué propusimos | Si la respuesta es otra |
| --- | --- | --- | --- |
| 1 | ¿**Anonimizar** al terminar el bloqueo cumple con "suprimir" (Ley art. 24; Regl. art. 2-XII)? ¿Basta con vaciar nombre, correo, notas libres y comentarios, y conservar tomas, *off* y puntajes con sus fechas exactas (secciones 9.5 y 9.6)? | Es el alcance que aprobó el proyecto. Tenemos duda de que baste: una serie larga de fechas puede señalar a alguien (Ley art. 2-IX) | Ampliar la excepción a más campos o a las fechas, o permitir el borrado físico |
| 2 | ¿Un código enviado al correo más el toque en "Acepto" es un "mecanismo de autenticación" válido como consentimiento **expreso y por escrito** (Ley art. 8)? | Sí, guardando versión, fecha y cuenta | Firma electrónica u otro paso en el registro |
| 3 | ¿Cuánto dura el **bloqueo**: 2, 5 o 10 años? | 5 años (LFPA art. 79) | Se cambia el plazo en el aviso y la configuración |
| 4 | ¿Se puede **reactivar** la cuenta durante el bloqueo, si la persona lo pide y vuelve a aceptar? | Sí | La cancelación sería definitiva desde el inicio |
| 5 | ¿Cómo participa una persona que **no puede consentir** por sí misma? ¿Qué documento se pide? ¿Aplica ya el CNPCF en Puebla? | No se le inscribe en el piloto | Se diseña un registro para representantes |
| 6 | ¿El acceso de un **acompañante** invitado es autorización de la persona, o una transferencia? | Autorización de la persona | Se agrega una cláusula de transferencia |

## 3. Dudas sobre investigación

| # | Duda concreta | Qué propusimos |
| --- | --- | --- |
| 7 | ¿Quién debe ser **responsable**: Araliz López Pintor como persona física, la universidad o ambas? Una persona física responde con su patrimonio | Araliz López Pintor, provisional |
| 8 | Si la institución que investiga es distinta del responsable, ¿la exportación es una **transferencia** que debe aceptarse por separado? | Sí, y nombrarla en el consentimiento |
| 9 | ¿Se puede invitar a participar antes de la aprobación del **comité de ética**? | No. Se deja apagado |
| 10 | ¿Se necesitan **dos testigos** (RIS art. 22) si todo ocurre en la app? ¿Cómo se cumple? | Sin resolver |
| 11 | ¿Qué debe decirse de **atención médica e indemnización** (RIS art. 21-X; NOM-012 num. 10.6) si el estudio solo usa datos? | Sin resolver |
| 12 | ¿El estudio es "sin riesgo" o "riesgo mínimo", si pregunta por el ánimo (RIS art. 17)? | Lo decide el comité |
| 13 | Si se invita a pacientes de alguien del equipo, ¿quién debe pedirles el consentimiento (RIS art. 24)? | Una persona ajena a su atención |
| 22 | ¿Qué **institución de salud** respalda el estudio (LGS art. 100-V; RIS art. 14-VI)? ¿Basta una universidad, si el estudio solo usa datos? | Sin resolver |

## 4. Dudas sobre los documentos

| # | Duda concreta | Qué propusimos |
| --- | --- | --- |
| 14 | ¿Se aplican todavía el **Reglamento de 2011** y los **Lineamientos de 2013**? ¿Hay un reglamento nuevo? | Usarlos como criterio más exigente |
| 15 | ¿Bastan los contratos en línea de los **proveedores**? De Expo no encontramos un contrato de encargo | Aceptar los de Supabase y Resend; preguntar a Expo |
| 16 | ¿Los datos de la app se consideran **expediente clínico**, con plazos propios de conservación? | No: no la opera un servicio médico |
| 17 | ¿Los puntajes y patrones automáticos entran en el art. 26-II de la Ley? Si es así, ¿cómo se cumple con el derecho a **oponerse**? | Por correo, caso por caso |
| 18 | ¿Se debe avisar a la **autoridad** de una vulneración, además de a las personas? | No lo encontramos en la ley |
| 19 | ¿Quién puede pedir los datos si la persona **fallece**? | Sin resolver |
| 20 | ¿Son válidos los **términos**, en especial las secciones 8, 10 y 11? ¿Aplica la ley de protección al consumidor a una app gratuita? | Redacción sin renuncia de derechos |
| 21 | ¿Conviene pedir que se acepten los **términos** por separado del consentimiento de uso? | Sí, por separado |
| 23 | ¿Es correcto bloquear cuentas tras **2 años sin uso** (Ley art. 10)? | 2 años, con aviso y 30 días para contestar |
| 24 | ¿Es aceptable enviar los códigos desde el **Gmail personal** de alguien del equipo mientras se crea la cuenta de la app? Ahí quedarían los correos de quienes viven con Parkinson | Solo mientras el piloto sea de 3 personas; después, la cuenta de la app |

## 5. Visto bueno

| Documento | Versión revisada | Fecha | Cambios pedidos |
| --- | --- | --- | --- |
| Aviso de privacidad integral | | | |
| Aviso de privacidad simplificado | | | |
| Consentimiento de uso | | | |
| Consentimiento de investigación | | | |
| Términos de uso | | | |
| Política de cancelación | | | |
