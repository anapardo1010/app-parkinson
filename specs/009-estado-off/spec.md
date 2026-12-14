# Spec 009 — Estado off

Estado: **implementado en la demo** (la ventana del aviso anticipado y el mínimo de registros son provisionales)

## Contexto

En el Parkinson, un "off" es un rato en que el efecto del medicamento (sobre todo la levodopa) se
acaba antes de la siguiente dosis y regresan los síntomas: rigidez, lentitud, temblor o bloqueos al
caminar. También hay "off" no motores, como ansiedad o bajón de ánimo. Los neurólogos ya piden a los
pacientes llevar un diario de horas en "on" y en "off", así que registrarlo tiene valor clínico.

El equipo pidió verlo en la demo (observaciones de diciembre de 2026).

## Para quién

- Persona con Parkinson.
- Acompañante con permiso "ver y registrar" (lo que registra queda como "observado").
- Acompañante de solo lectura: ve el estado, no registra.

## Qué debe hacer

1. **Registrar un off con un toque.** Botón grande "Estoy en off" en "Hoy". No pide escribir nada:
   en un off las manos responden mal.
2. **Avisar al acompañante.** El paciente elige en "Acompañantes" a quién avisar. Al registrar un off,
   se crea un aviso para cada acompañante elegido (menos quien lo registró). En la demo no hay
   servidor: el aviso se ve en la pantalla de calma ("así le llega a Juan") y en "Hoy" cuando se
   entra como ese acompañante.
3. **Calma en ese momento.** Después de registrar, una pantalla con cosas para relajarse. Primero
   lo que no requiere manos: respiración guiada, meditación, música y podcast. Después película,
   libro y un juego de memoria con tarjetas grandes y sin tiempo.
4. **Terminar el off.** "Ya me siento mejor" registra el fin. Todo se puede deshacer.
5. **Patrón con el tiempo.** Con los off registrados y las horas reales de las tomas, calcula cuánto
   tiempo después de la última toma suelen llegar los off. Se muestra en "Mi evolución" para llevarlo
   al neurólogo.
6. **Aviso anticipado.** Si hay patrón, "Hoy" muestra hacia qué hora suele llegar el siguiente off y,
   cerca de esa hora, sugiere buscar un lugar seguro. En el celular, si las notificaciones ya están
   permitidas, programa un aviso local al registrar una toma.

## Reglas

| Regla | Valor |
| --- | --- |
| Registro | Una fila por cambio de estado (`off` u `on`) en `registro_estado`. Solo se agrega; deshacer marca `eliminado_en` |
| Off activo | El último registro vigente es `off` |
| Minutos después de la toma | Minutos entre el inicio del off y la última toma registrada (a tiempo o tarde) antes de él, si fue en las 6 horas previas |
| Patrón | Mediana y rango intercuartil (P25 a P75). Se muestra con 5 off o más (provisional) |
| Aviso anticipado | Desde 30 minutos antes de la mediana hasta el P75 después de la última toma de hoy (provisional) |
| Notificaciones | No muestran el nombre del medicamento ni la palabra Parkinson |
| Quién elige a quién avisar | Solo el paciente |

## Lo que la app no hace

- No sugiere cambiar, adelantar ni agregar dosis. Solo muestra el patrón y recomienda comentarlo con
  el neurólogo.
- No atiende emergencias: la pantalla de calma recuerda llamar al 911 si hay una caída o algo más grave.

## Criterios de aceptación

- [x] Registrar un off toma un toque.
- [x] Un acompañante de solo lectura no puede registrar (la base lo rechaza).
- [x] Solo los acompañantes elegidos reciben el aviso; quien registra no se avisa a sí mismo.
- [x] Deshacer un off retira también sus avisos.
- [x] El patrón ignora los off registrados por error y los que no tienen una toma en las 6 horas previas.
- [x] Pruebas automáticas en `tests/off.test.ts`.

## Pendiente de definir (neurólogo y psicólogo)

- Si el registro distingue off motor y no motor, y qué síntomas pregunta (opcional, sin escribir).
- Ventana del aviso anticipado y número mínimo de registros para mostrar el patrón.
- Contenido real de calma (audios, películas, libros) y quién lo revisa.
- Aviso real al acompañante con notificaciones push (requiere el spec 005, Supabase).
