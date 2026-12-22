import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { rpc } from './supabase';

let token: string | null = null;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldShowBanner: true, shouldShowList: true, shouldSetBadge: false }),
  });
}

/** Pide permiso y asocia este teléfono a quien entró. Devuelve si las notificaciones quedaron activas. */
export async function activarPush(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    // En Android 13+ el canal debe existir antes de pedir el permiso.
    await Notifications.setNotificationChannelAsync('tareas', {
      name: 'Tareas y recompensas', importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 200, 120, 200], lightColor: '#4B32D6',
    });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return false;
    token = String((await Notifications.getDevicePushTokenAsync()).data);
    await rpc('registrar_dispositivo', { p_token: token });
    return true;
  } catch (e) {
    console.warn('Notificaciones no disponibles:', e);
    return false;
  }
}
export const desactivarPush = () => rpc('salir_dispositivo', { p_token: token });

export function alRecibir(fn: () => void) {
  if (Platform.OS === 'web') return () => {};
  const a = Notifications.addNotificationReceivedListener(fn);
  const b = Notifications.addNotificationResponseReceivedListener(fn);
  return () => { a.remove(); b.remove(); };
}

/**
 * Respaldo sin Firebase: el propio teléfono avisa en la mañana las tareas de los próximos días.
 * Con push activo se cancela, porque el aviso ya llega desde el servidor.
 */
export async function programarMananas(mananas: { fecha: string; titulo: string; cuerpo: string }[], hora: string) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const x of mananas) {
      const date = new Date(`${x.fecha}T${hora}:00`);
      if (date.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: x.titulo, body: x.cuerpo },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'tareas' },
      });
    }
  } catch (e) { console.warn('No se pudieron programar los avisos:', e); }
}
