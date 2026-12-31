import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Icono } from '@/components/Icono';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { CONSENTIMIENTO_INVESTIGACION_ACTIVO } from '@/config/investigacion';
import { useRegistro } from '@/features/registro/borrador';
import { useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes } from '@/theme';

/**
 * Aviso de privacidad y consentimiento de uso (pantalla provisional hasta la fase B del spec 013).
 * Va después de confirmar el correo: el "Acepto" queda ligado a una cuenta verificada. Se guarda en la nube,
 * con documento, fecha y cuenta, al crear la cuenta en la pantalla siguiente.
 */
export default function Consentimiento() {
  const { contexto, authId } = useSesion();
  const registro = useRegistro();
  const [acepta, setAcepta] = useState(registro.aviso);
  const [investigacion, setInvestigacion] = useState(registro.investigacion);

  if (contexto) return <Redirect href="/hoy" />;
  if (!authId) return <Redirect href="/bienvenida" />;
  if (!registro.rol) return <Redirect href="/registro/rol" />;
  const esPaciente = registro.rol === 'paciente';

  const continuar = () => {
    // La participación en investigación la decide solo la persona con Parkinson, y siempre por separado.
    registro.cambiar({
      aviso: acepta, investigacion: CONSENTIMIENTO_INVESTIGACION_ACTIVO && esPaciente && investigacion, aceptadoEn: new Date().toISOString(),
    });
    router.push('/registro/nombre');
  };

  return (
    <Pantalla sinPestanas>
      <View style={{ gap: 12, marginTop: espacio.l }}>
        <Titulo>Su privacidad es primero</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          {CONSENTIMIENTO_INVESTIGACION_ACTIVO
            ? 'Sus datos de salud son suyos. Los usamos para mostrarle su evolución y, solo si usted lo decide, para investigación.'
            : 'Sus datos de salud son suyos. Los usamos para mostrarle su evolución y para que usted decida quién le acompaña.'}
        </Cuerpo>
      </View>

      <View style={{ borderTopWidth: 1, borderColor: colores.borde, marginTop: espacio.xl, paddingTop: espacio.l, gap: 14 }}>
        <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 18, color: colores.texto }}>Aviso de privacidad</Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acepta }}
          onPress={() => setAcepta(!acepta)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 }}
        >
          <View
            style={{
              width: 28, height: 28, borderRadius: 7, borderWidth: 2,
              borderColor: acepta ? colores.coralBoton : colores.bordeFuerte,
              backgroundColor: acepta ? colores.coralBoton : colores.blanco,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {acepta && <Icono nombre="check" tamano={20} color={colores.blanco} grosor={2.4} />}
          </View>
          <Cuerpo style={{ flex: 1 }}>Acepto el aviso de privacidad para usar la app</Cuerpo>
        </Pressable>
        <Enlace texto="Leer aviso completo" onPress={() => {}} />
      </View>

      {CONSENTIMIENTO_INVESTIGACION_ACTIVO && esPaciente && (
        <View style={{ borderTopWidth: 1, borderColor: colores.borde, marginTop: espacio.l, paddingTop: espacio.l, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 18, color: colores.texto }}>Participar en investigación</Text>
            <Secundario style={{ fontSize: 14 }}>Opcional</Secundario>
          </View>
          <Secundario style={{ fontSize: 17, lineHeight: 25 }}>
            Sus datos, sin nombre ni datos de contacto, ayudan a entender mejor el Parkinson en México. Puede cambiar esta decisión cuando quiera.
          </Secundario>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }}>
            <Cuerpo>Donar mis datos sin nombre</Cuerpo>
            <Switch
              accessibilityLabel="Donar mis datos sin nombre"
              value={investigacion}
              onValueChange={setInvestigacion}
              trackColor={{ true: colores.coralTexto, false: '#A8A29A' }}
              thumbColor={colores.blanco}
              {...({ activeThumbColor: colores.blanco } as object)}
            />
          </View>
          <Secundario style={{ fontSize: 15 }}>La app funciona igual si decide no participar.</Secundario>
        </View>
      )}

      {CONSENTIMIENTO_INVESTIGACION_ACTIVO && !esPaciente && (
        <View style={{ marginTop: espacio.l }}>
          <Secundario style={{ fontSize: 15 }}>
            Usted se registra como acompañante. La participación en investigación la decide la persona a quien acompaña.
          </Secundario>
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl }}>
        <Boton texto="Continuar" onPress={continuar} deshabilitado={!acepta} />
      </View>
    </Pantalla>
  );
}
