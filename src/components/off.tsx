import { Linking, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AccesoPaciente, AvisoRecibido, CambioEstadoDetalle, ResumenOff } from '@/data/repositorio';
import { enlaceLlamar } from '@/features/directorio/enlaces';
import { anticiparOff, duracionLegible } from '@/features/off/patron';
import { telefonoLegible } from '@/features/off/telefono';
import { avisar } from '@/lib/avisar';
import { fechaHoraISO, horaLegible } from '@/lib/fechas';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { Icono } from './Icono';
import { Boton, Cuerpo, Etiqueta, Secundario } from './ui';

/** "Juan", "Juan y Laura", "Juan, Laura y Ana" */
export function listaNombres(nombres: string[]): string {
  const primeros = nombres.map((n) => n.split(' ')[0]);
  if (primeros.length <= 1) return primeros.join('');
  return `${primeros.slice(0, -1).join(', ')} y ${primeros[primeros.length - 1]}`;
}

type SeccionOffProps = {
  acceso: AccesoPaciente;
  estado: CambioEstadoDetalle | null;
  resumen: ResumenOff | null;
  destinos: string[];
  ocupado: boolean;
  onRegistrarOff: () => void;
  onYaMejor: () => void;
};

/**
 * Estado off en "Hoy" (spec 009): botón de un toque, off en curso o aviso anticipado.
 * Un toque y sin escribir: en un off las manos responden mal.
 */
export function SeccionOff({ acceso, estado, resumen, destinos, ocupado, onRegistrarOff, onYaMejor }: SeccionOffProps) {
  const esPaciente = acceso.rol === 'paciente';
  const quien = acceso.nombre;

  if (estado) {
    return (
      <View
        accessibilityLiveRegion="polite"
        style={{ backgroundColor: colores.naranjaTenue, borderRadius: radio.tarjeta, padding: espacio.m, gap: 10 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icono nombre="pausa" tamano={22} color={colores.texto} grosor={2.4} />
          <Etiqueta style={{ color: colores.texto }}>Estado ahora: en off</Etiqueta>
        </View>
        <Text style={{ fontFamily: fuentes.tituloMedio, fontSize: 24, color: colores.texto, letterSpacing: -0.3 }}>
          {esPaciente ? `En off desde las ${horaLegible(estado.ocurridoEn)}` : `${quien} está en off desde las ${horaLegible(estado.ocurridoEn)}`}
        </Text>
        {estado.fuente === 'observado' && <Secundario style={{ fontSize: 15 }}>{`Lo registró ${estado.registradoPor.split(' ')[0]}`}</Secundario>}
        <View style={{ gap: 8, marginTop: 4 }}>
          <Boton
            texto={esPaciente ? 'Algo para relajarme' : 'Ideas para acompañarle'}
            icono="audifonos"
            onPress={() => router.push(`/off?id=${estado.id}`)}
          />
          {acceso.puedeRegistrar ? (
            <Boton texto={esPaciente ? 'Ya me siento mejor' : `${quien} ya se siente mejor`} variante="contorno" deshabilitado={ocupado} onPress={onYaMejor} />
          ) : (
            <Secundario style={{ fontSize: 15 }}>Usted puede ver el estado, pero no registrarlo.</Secundario>
          )}
        </View>
      </View>
    );
  }

  const anticipacion = anticiparOff(resumen?.patron ?? null, resumen?.ultimaToma ?? null, fechaHoraISO(new Date()));
  const suOff = esPaciente ? 'Su off' : `El off de ${quien}`;

  return (
    <View style={{ gap: 10 }}>
      <Etiqueta>{esPaciente ? '¿Cómo se siente ahora?' : `¿Cómo está ${quien} ahora?`}</Etiqueta>

      {anticipacion && resumen?.patron && (
        <View
          style={[
            { borderRadius: radio.tarjeta, padding: espacio.m, gap: 4 },
            anticipacion.momento === 'cerca'
              ? { backgroundColor: colores.naranjaTenue }
              : { borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.superficie },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icono nombre="reloj" tamano={20} color={colores.texto} />
            <Text style={{ flex: 1, fontFamily: fuentes.textoMedio, fontSize: 17, color: colores.texto }}>
              {anticipacion.momento === 'cerca'
                ? `${suOff} podría llegar hacia las ${horaLegible(anticipacion.horaProbable)}`
                : `${suOff} suele llegar hacia las ${horaLegible(anticipacion.horaProbable)}`}
            </Text>
          </View>
          <Secundario style={{ fontSize: 15 }}>
            {anticipacion.momento === 'cerca'
              ? esPaciente
                ? 'Busque un lugar seguro y cómodo por si llega.'
                : `Puede estar cerca de ${quien} por si llega.`
              : `Según los registros, suele llegar unas ${duracionLegible(resumen.patron.mediana)} después del medicamento.`}
          </Secundario>
        </View>
      )}

      {acceso.puedeRegistrar ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={esPaciente ? 'Estoy en off' : `${quien} está en off`}
            accessibilityHint="Registra la hora con un toque"
            disabled={ocupado}
            onPress={onRegistrarOff}
            style={({ pressed }) => ({
              minHeight: TOQUE_MINIMO + 16, borderRadius: radio.boton, borderWidth: 2, borderColor: colores.texto,
              backgroundColor: pressed ? colores.segmento : colores.superficie,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, opacity: ocupado ? 0.5 : 1,
            })}
          >
            <Icono nombre="pausa" tamano={26} color={colores.texto} grosor={2.6} />
            <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 20, color: colores.texto }}>
              {esPaciente ? 'Estoy en off' : `${quien} está en off`}
            </Text>
          </Pressable>
          <Secundario style={{ fontSize: 15 }}>
            {destinos.length ? `Un toque registra la hora y le avisa a ${listaNombres(destinos)}.` : 'Un toque registra la hora.'}
          </Secundario>
        </>
      ) : (
        <Cuerpo style={{ fontSize: 17 }}>{`${quien} no ha registrado un off ahora.`}</Cuerpo>
      )}
    </View>
  );
}

/**
 * Lo que recibe un acompañante cuando el paciente registra un off (spec 009). Desde el spec 015 también le llega como
 * notificación; tocarla abre esta misma tarjeta. "Llamar" abre el teléfono con el número que la persona escribió en
 * Perfil; si no lo escribió, abre el teléfono para que lo marque.
 */
export function TarjetaAvisoRecibido({ aviso, onEnterado }: { aviso: AvisoRecibido; onEnterado: () => void }) {
  const registro = aviso.registradoPor.split(' ')[0];
  const nombre = aviso.paciente.split(' ')[0];
  const llamar = () => {
    Linking.openURL(aviso.telefono ? enlaceLlamar(aviso.telefono) : 'tel:').catch(() =>
      avisar(`Llamar a ${nombre}`, aviso.telefono ? `Marque el ${telefonoLegible(aviso.telefono)}.` : 'Abra el teléfono de su celular para llamarle.'));
  };
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: colores.coralTenue, borderRadius: radio.tarjeta, padding: espacio.m, gap: 6 }}
    >
      <Etiqueta style={{ color: colores.coralTexto }}>Aviso</Etiqueta>
      <Text style={{ fontFamily: fuentes.tituloMedio, fontSize: 22, color: colores.texto, letterSpacing: -0.3 }}>
        {`${aviso.paciente} avisó que necesita apoyo`}
      </Text>
      <Secundario style={{ fontSize: 16 }}>
        {`Registró que está en off a las ${horaLegible(aviso.ocurridoEn)}${registro !== nombre ? ` · lo registró ${registro}` : ''}`}
      </Secundario>
      <Cuerpo style={{ fontSize: 17 }}>
        {aviso.sigueEnOff ? 'Puede llamarle o acompañarle un rato.' : `${nombre} ya registró que se siente mejor.`}
      </Cuerpo>
      <View style={{ marginTop: 4, gap: 10 }}>
        <Boton
          texto={`Llamar a ${nombre}`}
          icono="telefono"
          etiquetaAccesible={aviso.telefono ? `Llamar a ${nombre}, ${telefonoLegible(aviso.telefono)}` : `Llamar a ${nombre}`}
          onPress={llamar}
        />
        {aviso.visto ? (
          <Secundario style={{ fontSize: 16, textAlign: 'center' }}>Usted ya vio este aviso.</Secundario>
        ) : (
          <Boton texto="Ya lo vi" variante="contorno" icono="check" onPress={onEnterado} />
        )}
      </View>
    </View>
  );
}
