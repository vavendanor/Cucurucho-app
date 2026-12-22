import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

// google-services.json viene de Firebase. Sin él la app compila igual, pero sin notificaciones push.
const firebase = existsSync('./google-services.json') ? './google-services.json' : undefined;

export default (): ExpoConfig => ({
  name: '¡Listo!',
  slug: 'listo-tareas',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  platforms: ['android', 'web'],
  android: {
    package: 'cl.mindtech.listo',
    versionCode: Number(process.env.VERSION_CODE ?? 1),
    googleServicesFile: firebase,
    adaptiveIcon: { backgroundColor: '#4B32D6', foregroundImage: './assets/android-icon-foreground.png', monochromeImage: './assets/android-icon-monochrome.png' },
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.RECORD_AUDIO', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'],
  },
  web: { favicon: './assets/favicon.png' },
  plugins: [
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 180, backgroundColor: '#4B32D6' }],
    ['expo-notifications', { icon: './assets/notificacion.png', color: '#4B32D6', defaultChannel: 'tareas' }],
    ['expo-image-picker', { cameraPermission: 'Para mandar la foto de la tarea terminada.', microphonePermission: false }],
  ],
});
