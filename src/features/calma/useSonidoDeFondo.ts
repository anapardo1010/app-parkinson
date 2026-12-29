import { useEffect, useRef, useState } from 'react';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { uriDeSonido } from './reproductor';
import { TipoSonido } from './sonido';

/**
 * Sonido generado que se repite mientras `activo` sea verdadero (spec 010).
 * El reproductor se libera solo al salir de la pantalla.
 */
export function useSonidoDeFondo(tipo: TipoSonido, activo: boolean) {
  const reproductor = useAudioPlayer(null);
  const cargado = useRef(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' }).catch(() => {});
  }, []);

  useEffect(() => {
    let vigente = true;
    if (!activo) {
      reproductor.pause();
      return;
    }
    (async () => {
      try {
        if (!cargado.current) {
          const uri = await uriDeSonido(tipo);
          if (!vigente) return;
          reproductor.replace({ uri });
          reproductor.loop = true;
          reproductor.volume = 0.6;
          cargado.current = true;
        }
        reproductor.play();
        setError(false);
      } catch {
        if (vigente) setError(true);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [activo, tipo, reproductor]);

  return { error };
}
