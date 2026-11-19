/**
 * components/Video.js
 *
 * Video con las mismas props que tenía el de expo-av (que Expo 58 ya no trae), hecho sobre
 * expo-video. Las pantallas lo usan igual que antes:
 *   source={{ uri }}, style, resizeMode ('contain' | 'cover' | 'stretch'), useNativeControls,
 *   shouldPlay, isLooping, isMuted, progressUpdateIntervalMillis,
 *   onPlaybackStatusUpdate(status), onReadyForDisplay({ naturalSize }), onError(mensaje).
 * Por ref: playAsync(), pauseAsync() y setPositionAsync(ms).
 *
 * El estado que recibe onPlaybackStatusUpdate tiene los campos de antes que usa la app:
 * isLoaded, isPlaying, isBuffering, positionMillis, durationMillis y didJustFinish.
 *
 * `style` va a un View que envuelve al video, y el video lo llena al 100 %: con la arquitectura
 * nueva, la vista de expo-video queda en 0 de alto si su tamaño sale solo de top/bottom
 * (absoluteFill), como en Reels.
 *
 * En la web el navegador (sobre todo Safari del iPhone) no deja que un video empiece solo con
 * sonido: play() falla con NotAllowedError hasta que la persona toca la página. Entonces el video
 * arranca sin sonido, con un ícono de bocina tachada, y el siguiente toque en cualquier parte le
 * regresa el sonido (dentro de un toque el navegador sí lo permite). En el iPhone además hace
 * falta playsInline para que se reproduzca dentro de la página y no en pantalla completa.
 */
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';

const CONTENT_FIT = { contain: 'contain', cover: 'cover', stretch: 'fill' };
const IS_WEB = Platform.OS === 'web';

const styles = StyleSheet.create({
  // overflow: las esquinas redondeadas del estilo también recortan el video.
  frame: { overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  soundBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    pointerEvents: 'none',
  },
});

/** Los <video> que expo-video tiene montados para este reproductor (solo en la web). */
function mountedVideosOf(player) {
  return [...(player._mountedVideos || [])];
}

// Videos web que el navegador dejó sin sonido (o sin arrancar) esperando un toque de la persona.
const waitingForTap = new Set();
let tapListenerAdded = false;

function restoreOnNextTap(entry) {
  waitingForTap.add(entry);
  if (tapListenerAdded || typeof document === 'undefined') return;
  tapListenerAdded = true;
  // En fase de captura, para que corra dentro del toque aunque otro elemento lo detenga.
  document.addEventListener('click', () => {
    [...waitingForTap].forEach((waiting) => waiting.restore());
  }, true);
}

/**
 * Tamaño con el que se ve el video. En el celular sale de un cuadro del video, porque el de la
 * pista viene sin rotar (los videos verticales de celular suelen guardarse acostados); en la web,
 * del <video>.
 */
async function displaySizeOf(player) {
  if (IS_WEB) {
    const element = mountedVideosOf(player)[0];
    return element?.videoWidth ? { width: element.videoWidth, height: element.videoHeight } : null;
  }
  try {
    const [frame] = await player.generateThumbnailsAsync(0, { maxWidth: 160, maxHeight: 160 });
    if (frame?.width && frame?.height) return { width: frame.width, height: frame.height };
  } catch {
    // Sin cuadro (p. ej. un formato raro): queda el tamaño de la pista.
  }
  const size = player.videoTrack?.size;
  return size?.width && size?.height ? { width: size.width, height: size.height } : null;
}

const Video = forwardRef(function Video({
  source,
  style,
  resizeMode = 'contain',
  useNativeControls = false,
  shouldPlay = false,
  isLooping = false,
  isMuted = false,
  progressUpdateIntervalMillis = 500,
  onPlaybackStatusUpdate,
  onReadyForDisplay,
  onError,
  ...viewProps
}, ref) {
  const uri = source?.uri || null;
  // Las pantallas pasan funciones nuevas en cada render: se leen siempre las últimas.
  const callbacks = useRef({});
  callbacks.current = { onPlaybackStatusUpdate, onReadyForDisplay, onError };
  const loaded = useRef(false);
  const sizeSent = useRef(false);
  const mutedProp = useRef(isMuted);
  mutedProp.current = isMuted;
  // Web: si la pantalla quiere que el video corra, y si el navegador le quitó el sonido.
  const wantsToPlay = useRef(false);
  const mutedByBrowser = useRef(false);
  const [showSoundBadge, setShowSoundBadge] = useState(false);
  const restore = useRef(null);
  const tapEntry = useRef({ restore: () => restore.current?.() });

  const player = useVideoPlayer(uri ? { uri } : null, (newPlayer) => {
    newPlayer.loop = isLooping;
    newPlayer.muted = isMuted;
    newPlayer.timeUpdateEventInterval = progressUpdateIntervalMillis / 1000;
  });

  // Se llama dentro del toque de la persona: ahí el navegador ya deja sonar y arrancar el video.
  restore.current = () => {
    waitingForTap.delete(tapEntry.current);
    if (mutedByBrowser.current && !mutedProp.current) player.muted = false;
    mutedByBrowser.current = false;
    setShowSoundBadge(false);
    if (wantsToPlay.current) mountedVideosOf(player).forEach((video) => video.play()?.catch?.(() => {}));
  };

  const playback = useRef({});
  playback.current = {
    play: () => {
      wantsToPlay.current = true;
      const videos = IS_WEB ? mountedVideosOf(player) : [];
      if (videos.length === 0) {
        player.play();
        return;
      }
      videos.forEach((video) => {
        video.play()?.catch?.((error) => {
          if (error?.name !== 'NotAllowedError' || !wantsToPlay.current) return;
          restoreOnNextTap(tapEntry.current);
          // Sin sonido el navegador sí lo deja arrancar solo (salvo p. ej. en modo de ahorro de
          // batería del iPhone: ahí espera el toque).
          if (!video.muted) {
            mutedByBrowser.current = true;
            player.muted = true;
            setShowSoundBadge(true);
            video.play()?.catch?.(() => {});
          }
        });
      });
    },
    pause: () => {
      wantsToPlay.current = false;
      player.pause();
    },
  };

  useEffect(() => {
    loaded.current = false;
    sizeSent.current = false;
    // Video nuevo: vuelve a intentar con sonido.
    waitingForTap.delete(tapEntry.current);
    if (mutedByBrowser.current) player.muted = mutedProp.current;
    mutedByBrowser.current = false;
    setShowSoundBadge(false);
  }, [player, uri]);

  useEffect(() => () => { waitingForTap.delete(tapEntry.current); }, []);

  useEffect(() => { player.loop = isLooping; }, [player, isLooping]);
  useEffect(() => { player.muted = isMuted; }, [player, isMuted]);
  useEffect(() => { player.timeUpdateEventInterval = progressUpdateIntervalMillis / 1000; }, [player, progressUpdateIntervalMillis]);
  useEffect(() => {
    if (shouldPlay) playback.current.play();
    else playback.current.pause();
  }, [player, shouldPlay, uri]);

  useEffect(() => {
    const report = (extra) => {
      const notify = callbacks.current.onPlaybackStatusUpdate;
      if (!notify) return;
      const duration = player.duration;
      notify({
        isLoaded: loaded.current && player.status !== 'error',
        isPlaying: player.playing,
        isBuffering: player.status === 'loading',
        isLooping: player.loop,
        isMuted: player.muted,
        positionMillis: Math.round((player.currentTime || 0) * 1000),
        durationMillis: duration > 0 ? Math.round(duration * 1000) : undefined,
        didJustFinish: false,
        ...extra,
      });
    };

    const subscriptions = [
      player.addListener('statusChange', ({ status, error }) => {
        if (status === 'error') {
          callbacks.current.onError?.(error?.message || 'No se pudo reproducir el video');
        }
        if (status === 'readyToPlay') {
          loaded.current = true;
          if (!sizeSent.current && callbacks.current.onReadyForDisplay) {
            sizeSent.current = true;
            displaySizeOf(player).then((naturalSize) => {
              if (naturalSize) callbacks.current.onReadyForDisplay?.({ naturalSize });
            });
          }
        }
        report();
      }),
      player.addListener('playingChange', () => report()),
      player.addListener('timeUpdate', () => report()),
      player.addListener('sourceLoad', () => report()),
      player.addListener('playToEnd', () => report({ didJustFinish: true })),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [player]);

  useImperativeHandle(ref, () => ({
    playAsync: async () => { playback.current.play(); },
    pauseAsync: async () => { playback.current.pause(); },
    setPositionAsync: async (millis) => { player.currentTime = (millis || 0) / 1000; },
  }), [player]);

  return (
    <View {...viewProps} style={[styles.frame, style]}>
      <VideoView
        // En Android, TextureView respeta las esquinas redondeadas y lo que se pone encima
        // (controles, listas); SurfaceView, el de fábrica, no.
        surfaceType="textureView"
        player={player}
        style={styles.fill}
        contentFit={CONTENT_FIT[resizeMode] || 'contain'}
        nativeControls={useNativeControls}
        {...(IS_WEB ? { playsInline: true } : null)}
      />
      {showSoundBadge ? (
        <View style={styles.soundBadge}>
          <Ionicons name="volume-mute" size={16} color="#fff" />
        </View>
      ) : null}
    </View>
  );
});

export default Video;
