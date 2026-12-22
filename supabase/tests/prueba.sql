-- Prueba de punta a punta del esquema. Uso: supabase/tests/correr.sh
\set ON_ERROR_STOP on
\set QUIET on
begin;
create schema prueba; grant all on schema prueba to authenticated, service_role;
create function prueba.soy(u text, anon boolean default false) returns void language sql security definer as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = u), 'is_anonymous', anon)::text, true) $$;
create function prueba.igual(que text, a anyelement, b anyelement) returns void language plpgsql as $$
begin if a is distinct from b then raise exception 'FALLA %: % <> %', que, a, b; end if; raise notice 'ok  %', que; end $$;
create function prueba.falla(que text, q text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'ok  % (%)', que, sqlerrm; return; end; raise exception 'FALLA %: debía dar error', que; end $$;
insert into auth.users (email, is_anonymous) values ('mama', false), ('otra', false), ('tel1', true), ('tel2', true);

create temp table v (k text primary key, id uuid, t text); grant all on v to authenticated;

set local role authenticated;
select prueba.soy('tel1', true);
select prueba.falla('un niño no crea familia', $$select crear_familia('x','y')$$);
select prueba.soy('mama');
insert into v select 'f', crear_familia('Mamá', 'Los Primos', 'America/Santiago');
insert into v select 'sofi', guardar_nino(null, 'Sofía', '🦊', 'mora', '1234');
insert into v select 'mateo', guardar_nino(null, 'Mateo', '🦖', 'menta', '5678');
insert into v select 'codigo', null, codigo from familias;
select prueba.falla('PIN malo', $$select guardar_nino(null, 'Z', 'z', 'mora', '12')$$);

create function prueba.tarea(titulo text, periodo text, ninos text[], extra jsonb default '{}') returns uuid language sql as $$
  select guardar_tarea(jsonb_build_object('titulo', titulo, 'emoji', '⭐', 'detalle', '', 'puntos', 10, 'periodo', periodo, 'repite', true,
    'dias_semana', '[1,2,3,4,5,6,7]'::jsonb, 'requiere_revision', true, 'pide_foto', false,
    'ninos', (select jsonb_agg(id) from v where k = any (ninos))) || extra) $$;
insert into v select 'cama', prueba.tarea('Hacer la cama', 'dia', '{sofi,mateo}');
insert into v select 'pieza', prueba.tarea('Ordenar la pieza', 'semana', '{sofi}', '{"requiere_revision":false,"puntos":50}');
insert into v select 'libro', prueba.tarea('Leer un libro', 'mes', '{sofi}');
select prueba.igual('hoy: 1 diaria por niño', (select count(*) from items where tarea_id = (select id from v where k='cama') and inicio = (now() at time zone 'America/Santiago')::date), 2::bigint);
select prueba.igual('semanal parte en lunes', (select bool_and(extract(isodow from inicio) = 1 and fin = inicio + 6) from items where periodo = 'semana'), true);
select prueba.igual('mensual cubre el mes', (select bool_and(extract(day from inicio) = 1 and extract(day from fin + 1) = 1) from items where periodo = 'mes'), true);
insert into recompensas (familia_id, titulo, tipo, periodo) select id, 'Ir al parque', 'meta', 'dia' from v where k='f';
insert into recompensas (familia_id, titulo, tipo, costo) select id, 'Helado', 'puntos', 50 from v where k='f';

-- otra familia no ve ni toca nada
select prueba.soy('otra');
insert into v select 'f2', crear_familia('Otra', 'Vecinos');
select prueba.igual('otra familia no ve niños', (select count(*) from ninos), 0::bigint);
select prueba.igual('otra familia no ve tareas', (select count(*) from tareas), 0::bigint);
select prueba.falla('no edita tarea ajena', format($$select borrar_tarea(%L)$$, (select id from v where k='cama')));
select prueba.falla('no crea recompensa ajena', format($$insert into recompensas (familia_id,titulo,tipo,costo) values (%L,'x','puntos',1)$$, (select id from v where k='f')));
select aprobar_items(array(select id from v));

-- entrada del niño
select prueba.soy('tel1', true);
select prueba.igual('sin PIN no ve nada', (select count(*) from items) + (select count(*) from familias), 0::bigint);
select prueba.igual('con código ve los nombres', jsonb_array_length(ver_familia(lower((select t from v where k='codigo'))) -> 'ninos'), 2);
select prueba.igual('PIN incorrecto', (entrar_nino((select t from v where k='codigo'), (select id from v where k='sofi'), '0000') ->> 'ok'), 'false');
select prueba.igual('PIN correcto', (entrar_nino((select t from v where k='codigo'), (select id from v where k='sofi'), '1234') ->> 'ok'), 'true');
select prueba.igual('solo ve lo suyo', (select count(distinct nino_id) from items), 1::bigint);
select prueba.igual('no ve a su hermano', (select count(*) from ninos), 1::bigint);
select prueba.falla('no toca tablas directo', $$update items set estado = 'aprobada'$$);
select prueba.falla('no se regala puntos', format($$select dar_puntos(%L, 100, 'x')$$, (select id from v where k='sofi')));
select prueba.falla('no ve los PIN', $$select * from private.pines$$);
insert into v select 'icama', id from items where tarea_id = (select id from v where k='cama') order by inicio limit 1;
insert into v select 'manana', id from items where tarea_id = (select id from v where k='cama') order by inicio offset 1 limit 1;
insert into v select 'ipieza', id from items where tarea_id = (select id from v where k='pieza') order by inicio limit 1;
select editar_mi_perfil('  Sofi la Zorra ', '🦄', 'cielo');
select prueba.igual('edita su apodo y no su nombre', (select apodo || '/' || nombre || emoji from ninos), 'Sofi la Zorra/Sofía🦄');
select prueba.falla('no edita la ficha de la mamá', $$select guardar_nino((select id from ninos), 'X', 'x', 'mora', null)$$);
select prueba.falla('no adelanta tareas', format($$select completar_item(%L)$$, (select id from v where k='manana')));
select prueba.falla('canje sin puntos', $$select canjear((select id from recompensas where tipo='puntos'))$$);
select prueba.igual('queda por revisar', completar_item((select id from v where k='icama')), 'enviada');
select deshacer_item((select id from v where k='icama'));
select completar_item((select id from v where k='icama'));
select prueba.igual('sin revisión se aprueba sola', completar_item((select id from v where k='ipieza')), 'aprobada');
select prueba.igual('suma 50', (select puntos from saldos), 50);
select canjear((select id from recompensas where tipo='puntos'));
select prueba.igual('descuenta el canje', (select puntos from saldos), 0);
select registrar_dispositivo('token-de-prueba-1234567890');

-- la mamá revisa
select prueba.soy('mama');
select prueba.igual('la mamá recibe avisos', (select count(*) from avisos where tipo in ('completada','canje')), 4::bigint);
select prueba.igual('aún no gana la meta', (select count(*) from canjes where inicio is not null), 0::bigint);
select devolver_item((select id from v where k='icama'), 'Falta la almohada');
select prueba.soy('tel1', true); select completar_item((select id from v where k='icama')); select prueba.soy('mama');
select aprobar_items(array[(select id from v where k='icama')]);
select aprobar_items(array[(select id from v where k='icama')]);
select prueba.igual('aprueba una sola vez', (select puntos from saldos), 10);
select prueba.igual('gana la meta del día', (select count(*) from canjes where titulo = 'Ir al parque'), 1::bigint);
select resolver_canje((select id from canjes where titulo = 'Helado'), false);
select prueba.igual('al cancelar devuelve puntos', (select puntos from saldos), 60);
-- editar conserva lo hecho
select guardar_tarea(jsonb_build_object('id', (select id from v where k='cama'), 'titulo','Hacer la cama','emoji','🛏️','detalle','','puntos',20,'periodo','dia','repite',true,'dias_semana','[1,2,3,4,5,6,7]'::jsonb,'requiere_revision',true,'pide_foto',false,'ninos',(select jsonb_agg(id) from v where k in ('sofi','mateo'))));
select prueba.igual('editar conserva lo aprobado', (select estado from items where id = (select id from v where k='icama')), 'aprobada');

-- bloqueo por intentos
select prueba.soy('tel2', true);
select entrar_nino((select t from v where k='codigo'), (select id from v where k='mateo'), '0000') from generate_series(1,5);
select prueba.igual('se bloquea a los 5 intentos', (entrar_nino((select t from v where k='codigo'), (select id from v where k='mateo'), '5678') ->> 'ok'), 'false');

-- reloj: movemos la zona de la familia para que sean las 8 y pico, y luego las 20 y pico
reset role;
delete from avisos;
create function prueba.zona(h int) returns text language sql as $$
  select 'Etc/GMT' || case when d > 0 then '-' || d when d < 0 then '+' || -d else '' end
  from (select ((h - extract(hour from now() at time zone 'UTC')::int + 36) % 24) - 12 as d) x $$;
update familias set zona = prueba.zona(8), hora_manana = '08:00' where id = (select id from v where k='f');
delete from items where nino_id = (select id from v where k='mateo') and id not in (select id from items where nino_id = (select id from v where k='mateo') order by inicio limit 1);
update items set inicio = (now() at time zone prueba.zona(8))::date, fin = (now() at time zone prueba.zona(8))::date
  where id in (select id from items where nino_id = (select id from v where k='mateo') order by inicio limit 1);
select private.tick(); select private.tick();
select prueba.igual('un solo aviso de la mañana por niño', (select count(*) from avisos where tipo='manana' and nino_id = (select id from v where k='mateo')), 1::bigint);
select prueba.igual('texto de la mañana', (select cuerpo from avisos where tipo='manana' and nino_id = (select id from v where k='mateo')), 'Hoy tienes 1 tarea: 🛏️ Hacer la cama');
update tareas set hora_desde = '01:00', hora_hasta = '02:00' where id = (select id from v where k='cama');
update items set empieza_at = now() - interval '5 min', vence_at = now() + interval '50 min' where id = (select id from items where nino_id = (select id from v where k='mateo') and estado='pendiente' order by inicio limit 1);
select private.tick();
select prueba.igual('aviso de inicio', (select count(*) from avisos where tipo='inicio'), 1::bigint);
update items set empieza_at = now() - interval '40 min', vence_at = now() + interval '20 min' where aviso_inicio_at is not null;
select private.tick(); select private.tick();
select prueba.igual('aviso de que queda poco', (select count(*) from avisos where tipo='pronto'), 1::bigint);
update items set vence_at = now() - interval '1 min' where aviso_inicio_at is not null;
select private.tick(); select private.tick();
select prueba.igual('hora vencida: niño y mamá', (select count(*) from avisos where tipo='vencida'), 2::bigint);
update familias set zona = prueba.zona(20), hora_tarde = '20:00' where id = (select id from v where k='f');
update items set inicio = (now() at time zone prueba.zona(20))::date, fin = (now() at time zone prueba.zona(20))::date where aviso_inicio_at is not null;
select private.tick();
select prueba.igual('aviso de la tarde', (select titulo from avisos where tipo='tarde' and nino_id = (select id from v where k='mateo')), 'Te queda 1 tarea');
set local role service_role;
select prueba.igual('envío encuentra el teléfono de Sofía', (select count(*) > 0 from tomar_avisos() where tokens = '{token-de-prueba-1234567890}'), true);
select prueba.igual('no se envía dos veces', (select count(*) from tomar_avisos()), 0::bigint);
rollback;
\echo TODO OK
