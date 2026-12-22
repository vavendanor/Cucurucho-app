# Cucurucho

App Android de tareas y recompensas para niños, con dos roles: **tutor** (administra) y **niño** (cada uno con su panel).

## Ponerla en marcha

1. **Supabase**: crea un proyecto y aplica las dos migraciones de `supabase/migrations`. En Authentication activa *Allow anonymous sign-ins* (entrada de los niños con código y PIN).
2. **Firebase** (notificaciones): crea un proyecto, agrega una app Android con paquete `cl.mindtech.listo`, descarga `google-services.json` y genera una llave de cuenta de servicio.
3. **Función de envío**: despliega `supabase/functions/enviar-avisos` sin verificación de JWT, con los secretos `FIREBASE_CUENTA` (el JSON de la cuenta de servicio) y `AVISOS_SECRETO` (un texto largo al azar). Luego, en SQL:
   ```sql
   insert into private.config values
     ('avisos_url', 'https://TU-PROYECTO.supabase.co/functions/v1/enviar-avisos'),
     ('avisos_secreto', 'EL MISMO TEXTO');
   ```
4. **APK**: `./compilar-apk.sh`, o la acción *Compilar APK* en GitHub (variables `SUPABASE_URL` y `SUPABASE_KEY`; secretos `GOOGLE_SERVICES_JSON`, `FIRMA_BASE64` y `FIRMA_CLAVE`). Usa siempre la misma firma: Android no actualiza una app firmada con otra.

## Avisos

Sin Firebase solo funciona el aviso de la mañana, que programa el propio teléfono del niño. Todo lo demás necesita Firebase.

El reloj `private.tick()` corre cada minuto: tareas del día en la mañana (7:00, se cambia en Familia), inicio de las tareas con hora, 30 minutos antes de que terminen, cuando se pasa la hora y un repaso en la tarde. Al tutor le llega cada tarea completada, cada canje y el resumen de ayer.
