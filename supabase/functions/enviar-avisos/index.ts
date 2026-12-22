// Manda al teléfono los avisos pendientes usando Firebase Cloud Messaging.
// La llama la base de datos (private.despachar) con un secreto que se verifica en la base.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@6';

type Aviso = { id: string; nino_id: string | null; tipo: string; titulo: string; cuerpo: string; tokens: string[] };
let acceso: { token: string; vence: number } | null = null;

async function tokenGoogle(cuenta: { client_email: string; private_key: string }) {
  if (acceso && acceso.vence > Date.now() + 60_000) return acceso.token;
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(cuenta.client_email).setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt().setExpirationTime('1h').sign(await importPKCS8(cuenta.private_key, 'RS256'));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google rechazó la cuenta de servicio: ${j.error_description ?? j.error}`);
  acceso = { token: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return acceso.token;
}

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: autorizado } = await sb.rpc('aviso_autorizado', { p_secreto: req.headers.get('x-avisos-secreto') ?? '' });
  if (autorizado !== true) return new Response('No autorizado', { status: 401 });
  const crudo = Deno.env.get('FIREBASE_CUENTA');
  if (!crudo) return new Response('Falta FIREBASE_CUENTA', { status: 503 });
  try {
    const cuenta = JSON.parse(crudo);
    const google = await tokenGoogle(cuenta); // antes de tomar avisos, para no perderlos si falla
    const { data, error } = await sb.rpc('tomar_avisos');
    if (error) throw error;
    const fallidos: string[] = [], malos: string[] = [];
    await Promise.all((data as Aviso[]).map(async (a) => {
      const res = await Promise.all(a.tokens.map(async (token) => {
        try {
          const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`, {
            method: 'POST', headers: { Authorization: `Bearer ${google}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: {
              token, notification: { title: a.titulo, body: a.cuerpo }, data: { tipo: a.tipo },
              android: { priority: 'HIGH', ttl: '14400s', notification: { channel_id: 'tareas' } },
            } }),
          });
          if (r.ok) return 'ok';
          const j = await r.json().catch(() => ({}));
          const codigo = j.error?.details?.find((d: { errorCode?: string }) => d.errorCode)?.errorCode ?? '';
          console.error('FCM', r.status, codigo, j.error?.message);
          if (codigo === 'UNREGISTERED') { malos.push(token); return 'malo'; }
          return r.status === 429 || r.status >= 500 ? 'reintentar' : 'malo';
        } catch { return 'reintentar'; }
      }));
      // Si llegó a algún teléfono no se repite, para no duplicar notificaciones.
      if (res.includes('reintentar') && !res.includes('ok')) fallidos.push(a.id);
    }));
    if (fallidos.length || malos.length) await sb.rpc('cerrar_envio', { p_fallidos: fallidos, p_tokens_malos: malos });
    return Response.json({ avisos: data.length, fallidos: fallidos.length });
  } catch (e) {
    console.error(e);
    return new Response('Error al enviar', { status: 500 });
  }
});
