# Cucurucho: app de tareas y recompensas

Expo (ver versión en `package.json`; revisar los documentos de esa versión antes de usar sus APIs), TypeScript y Supabase. Solo Android; la web se usa para probar pantallas.

- La navegación es estado de React (`App.tsx` y pestañas). No hay Expo Router.
- Toda regla de negocio vive en `supabase/migrations` (funciones SQL y RLS). El niño nunca escribe tablas directo, solo por funciones.
- `src/logica.ts` repite en la app las reglas de `private.revisar_metas`; si cambia una, cambia la otra.
- Después de cambiar SQL: `supabase/tests/correr.sh`. Después de cambiar la app: `npx tsc --noEmit`.
- `android/` se genera al compilar. No se edita a mano.
