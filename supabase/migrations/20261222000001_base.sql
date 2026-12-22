-- App de tareas y recompensas: esquema, permisos y avisos programados.
-- Un tutor administra una familia. Cada niño entra con el código de la familia y su PIN.

create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tablas

create table public.familias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  codigo text not null unique,
  zona text not null default 'America/Santiago',
  hora_manana time not null default '07:00' check (hora_manana between '04:00' and '12:00'),
  hora_tarde time not null default '19:30' check (hora_tarde between '14:00' and '22:30'),
  ultima_manana date,
  ultima_tarde date,
  items_hasta date,
  creada_at timestamptz not null default now()
);

create table public.tutores (
  user_id uuid primary key references auth.users on delete cascade,
  familia_id uuid not null references public.familias on delete cascade,
  nombre text not null check (length(trim(nombre)) between 1 and 40)
);
create index on public.tutores (familia_id);

create table public.ninos (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  nombre text not null check (length(trim(nombre)) between 1 and 40),
  apodo text check (length(trim(apodo)) between 1 and 20), -- lo elige el niño; si falta se usa el nombre
  emoji text not null default '🦊',
  color text not null default 'mora',
  creado_at timestamptz not null default now()
);
create index on public.ninos (familia_id);

create table private.pines (
  nino_id uuid primary key references public.ninos on delete cascade,
  hash text not null,
  intentos int not null default 0,
  bloqueado_hasta timestamptz
);

-- Qué niño está usando cada teléfono (el teléfono entra como usuario anónimo).
create table private.sesiones_nino (
  user_id uuid primary key references auth.users on delete cascade,
  nino_id uuid not null references public.ninos on delete cascade
);
create index on private.sesiones_nino (nino_id);

create table public.tareas (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  titulo text not null check (length(trim(titulo)) between 1 and 80),
  emoji text not null default '⭐',
  detalle text check (length(detalle) <= 300),
  puntos int not null default 10 check (puntos between 0 and 1000),
  periodo text not null default 'dia' check (periodo in ('dia','semana','mes')),
  repite boolean not null default true,
  dias_semana int[] not null default '{1,2,3,4,5,6,7}' check (dias_semana <@ '{1,2,3,4,5,6,7}'), -- 1 = lunes
  fecha_inicio date not null,
  fecha_fin date check (fecha_fin >= fecha_inicio),
  hora_desde time,
  hora_hasta time,
  requiere_revision boolean not null default true,
  pide_foto boolean not null default false,
  activa boolean not null default true,
  creada_at timestamptz not null default now(),
  check (hora_desde is null or hora_hasta is null or hora_hasta > hora_desde),
  check (periodo = 'dia' or (hora_desde is null and hora_hasta is null))
);
create index on public.tareas (familia_id);

create table public.tarea_ninos (
  tarea_id uuid not null references public.tareas on delete cascade,
  nino_id uuid not null references public.ninos on delete cascade,
  primary key (tarea_id, nino_id)
);
create index on public.tarea_ninos (nino_id);

-- Cada vez que toca hacer una tarea: una fila por niño y por día, semana o mes.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  tarea_id uuid not null references public.tareas on delete cascade,
  nino_id uuid not null references public.ninos on delete cascade,
  periodo text not null,
  inicio date not null,
  fin date not null,
  puntos int not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','enviada','aprobada')),
  empieza_at timestamptz,
  vence_at timestamptz not null,
  cierra_at timestamptz not null,
  hecha_at timestamptz,
  foto text,
  nota text,
  aviso_inicio_at timestamptz,
  aviso_pronto_at timestamptz,
  aviso_vencida_at timestamptz,
  unique (tarea_id, nino_id, inicio)
);
create index on public.items (nino_id, fin);
create index on public.items (familia_id, fin);
create index items_pendientes on public.items (vence_at) where estado = 'pendiente';

create table public.recompensas (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  nino_id uuid references public.ninos on delete cascade, -- null = para todos
  titulo text not null check (length(trim(titulo)) between 1 and 80),
  emoji text not null default '🎁',
  tipo text not null check (tipo in ('meta','puntos')),
  costo int check (costo between 1 and 100000),
  periodo text check (periodo in ('dia','semana','mes')),
  porcentaje int not null default 100 check (porcentaje between 10 and 100),
  activa boolean not null default true,
  creada_at timestamptz not null default now(),
  check ((tipo = 'puntos' and costo is not null) or (tipo = 'meta' and periodo is not null))
);
create index on public.recompensas (familia_id);

create table public.canjes (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  recompensa_id uuid references public.recompensas on delete set null,
  nino_id uuid not null references public.ninos on delete cascade,
  titulo text not null,
  emoji text not null,
  costo int not null default 0,
  inicio date, -- período que se ganó (solo metas)
  estado text not null default 'pendiente' check (estado in ('pendiente','entregada','cancelada')),
  creado_at timestamptz not null default now(),
  resuelto_at timestamptz,
  unique (recompensa_id, nino_id, inicio)
);
create index on public.canjes (nino_id);
create index on public.canjes (familia_id);

create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  nino_id uuid not null references public.ninos on delete cascade,
  puntos int not null,
  motivo text not null,
  item_id uuid unique references public.items on delete set null,
  creado_at timestamptz not null default now()
);
create index on public.movimientos (nino_id);
create index on public.movimientos (familia_id);

create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  nino_id uuid references public.ninos on delete cascade, -- null = para el tutor
  tipo text not null,
  titulo text not null,
  cuerpo text not null,
  leido boolean not null default false,
  creado_at timestamptz not null default now(),
  enviado_at timestamptz,
  intentos int not null default 0
);
create index on public.avisos (familia_id, creado_at desc);
create index on public.avisos (nino_id, creado_at desc);
create index avisos_por_enviar on public.avisos (creado_at) where enviado_at is null;

-- Un teléfono compartido puede recibir los avisos de más de un niño.
create table private.dispositivos (
  token text not null,
  familia_id uuid not null references public.familias on delete cascade,
  nino_id uuid references public.ninos on delete cascade,
  actualizado_at timestamptz not null default now(),
  unique nulls not distinct (token, nino_id)
);
create index on private.dispositivos (familia_id);
create index on private.dispositivos (nino_id);

create table private.config (clave text primary key, valor text not null);

-- ---------------------------------------------------------------- quién soy

create function private.mi_familia() returns uuid
language sql stable security definer set search_path = '' as
$$ select familia_id from public.tutores where user_id = (select auth.uid()) $$;

create function private.mi_nino() returns uuid
language sql stable security definer set search_path = '' as
$$ select nino_id from private.sesiones_nino where user_id = (select auth.uid()) $$;

create function private.familia_de_nino() returns uuid
language sql stable security definer set search_path = '' as
$$ select n.familia_id from private.sesiones_nino s join public.ninos n on n.id = s.nino_id
   where s.user_id = (select auth.uid()) $$;

create function private.exigir_tutor() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare f uuid := private.mi_familia();
begin
  if f is null then raise exception 'Solo el tutor puede hacer esto'; end if;
  return f;
end $$;

create function private.exigir_nino() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare n uuid := private.mi_nino();
begin
  if n is null then raise exception 'Vuelve a entrar con tu PIN'; end if;
  return n;
end $$;

-- ---------------------------------------------------------------- permisos (RLS)

alter table public.familias enable row level security;
alter table public.tutores enable row level security;
alter table public.ninos enable row level security;
alter table public.tareas enable row level security;
alter table public.tarea_ninos enable row level security;
alter table public.items enable row level security;
alter table public.recompensas enable row level security;
alter table public.canjes enable row level security;
alter table public.movimientos enable row level security;
alter table public.avisos enable row level security;
alter table private.pines enable row level security;
alter table private.sesiones_nino enable row level security;
alter table private.dispositivos enable row level security;
alter table private.config enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.tutores, public.ninos, public.tareas, public.tarea_ninos, public.items,
  public.recompensas, public.canjes, public.movimientos, public.avisos, public.familias to authenticated;
grant update (nombre, hora_manana, hora_tarde) on public.familias to authenticated;
grant update (leido) on public.avisos to authenticated;
grant insert (familia_id, nino_id, titulo, emoji, tipo, costo, periodo, porcentaje) on public.recompensas to authenticated;
grant update (nino_id, titulo, emoji, tipo, costo, periodo, porcentaje, activa) on public.recompensas to authenticated;

create policy familia_ver on public.familias for select to authenticated
  using (id = (select private.mi_familia()) or id = (select private.familia_de_nino()));
create policy familia_editar on public.familias for update to authenticated
  using (id = (select private.mi_familia())) with check (id = (select private.mi_familia()));
create policy tutor_ver on public.tutores for select to authenticated
  using (familia_id = (select private.mi_familia()));
create policy nino_ver on public.ninos for select to authenticated
  using (familia_id = (select private.mi_familia()) or id = (select private.mi_nino()));
create policy tarea_ver on public.tareas for select to authenticated
  using (familia_id = (select private.mi_familia()) or familia_id = (select private.familia_de_nino()));
create policy tarea_ninos_ver on public.tarea_ninos for select to authenticated
  using (nino_id = (select private.mi_nino())
    or exists (select 1 from public.ninos n where n.id = nino_id and n.familia_id = (select private.mi_familia())));
create policy item_ver on public.items for select to authenticated
  using (familia_id = (select private.mi_familia()) or nino_id = (select private.mi_nino()));
create policy recompensa_ver on public.recompensas for select to authenticated
  using (familia_id = (select private.mi_familia())
    or (familia_id = (select private.familia_de_nino()) and (nino_id is null or nino_id = (select private.mi_nino()))));
create policy recompensa_crear on public.recompensas for insert to authenticated
  with check (familia_id = (select private.mi_familia())
    and (nino_id is null or exists (select 1 from public.ninos n where n.id = nino_id and n.familia_id = (select private.mi_familia()))));
create policy recompensa_editar on public.recompensas for update to authenticated
  using (familia_id = (select private.mi_familia()))
  with check (familia_id = (select private.mi_familia())
    and (nino_id is null or exists (select 1 from public.ninos n where n.id = nino_id and n.familia_id = (select private.mi_familia()))));
create policy canje_ver on public.canjes for select to authenticated
  using (familia_id = (select private.mi_familia()) or nino_id = (select private.mi_nino()));
create policy movimiento_ver on public.movimientos for select to authenticated
  using (familia_id = (select private.mi_familia()) or nino_id = (select private.mi_nino()));
create policy aviso_ver on public.avisos for select to authenticated
  using ((nino_id is null and familia_id = (select private.mi_familia())) or nino_id = (select private.mi_nino()));
create policy aviso_leer on public.avisos for update to authenticated
  using ((nino_id is null and familia_id = (select private.mi_familia())) or nino_id = (select private.mi_nino()));

create view public.saldos with (security_invoker = true) as
  select nino_id, sum(puntos)::int as puntos from public.movimientos group by nino_id;
revoke all on public.saldos from anon, authenticated;
grant select on public.saldos to authenticated;

-- ---------------------------------------------------------------- generar lo que toca hacer

create function private.generar_items(p_familia uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  z text; hoy date; hasta date;
begin
  select zona into z from public.familias where id = p_familia;
  hoy := (now() at time zone z)::date;
  hasta := greatest((date_trunc('month', hoy) + interval '1 month - 1 day')::date, hoy + 14);
  hasta := (date_trunc('week', hasta) + interval '6 days')::date;

  insert into public.items (familia_id, tarea_id, nino_id, periodo, inicio, fin, puntos, empieza_at, vence_at, cierra_at)
  select t.familia_id, t.id, tn.nino_id, t.periodo, p.ini, p.fin, t.puntos,
         (p.ini + t.hora_desde) at time zone z,
         case when t.hora_hasta is null then (p.fin + 1)::timestamp at time zone z
              else (p.fin + t.hora_hasta) at time zone z end,
         (p.fin + 1)::timestamp at time zone z
  from public.tareas t
  join public.tarea_ninos tn on tn.tarea_id = t.id
  cross join lateral (
    select d::date as ini, d::date as fin
      from generate_series(greatest(hoy, t.fecha_inicio)::timestamp, hasta::timestamp, interval '1 day') d
      where t.periodo = 'dia'
        and (case when t.repite then extract(isodow from d)::int = any (t.dias_semana) else d::date = t.fecha_inicio end)
    union all
    select d::date, (d + interval '6 days')::date
      from generate_series(date_trunc('week', greatest(hoy, t.fecha_inicio)::timestamp), hasta::timestamp, interval '1 week') d
      where t.periodo = 'semana' and (t.repite or d = date_trunc('week', t.fecha_inicio::timestamp))
    union all
    select d::date, (d + interval '1 month - 1 day')::date
      from generate_series(date_trunc('month', greatest(hoy, t.fecha_inicio)::timestamp), hasta::timestamp, interval '1 month') d
      where t.periodo = 'mes' and (t.repite or d = date_trunc('month', t.fecha_inicio::timestamp))
  ) p
  where t.familia_id = p_familia and t.activa and (t.fecha_fin is null or p.ini <= t.fecha_fin)
  on conflict (tarea_id, nino_id, inicio) do nothing;

  update public.familias set items_hasta = hasta where id = p_familia;
end $$;

-- ---------------------------------------------------------------- avisos

create function private.avisar(p_familia uuid, p_nino uuid, p_tipo text, p_titulo text, p_cuerpo text) returns void
language sql security definer set search_path = '' as
$$ insert into public.avisos (familia_id, nino_id, tipo, titulo, cuerpo) values (p_familia, p_nino, p_tipo, p_titulo, p_cuerpo) $$;

-- Llama a la función que manda las notificaciones al teléfono. Si falla, nada se bloquea:
-- el aviso queda guardado y se reintenta en el minuto siguiente.
create function private.despachar() returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secreto text;
begin
  select valor into v_url from private.config where clave = 'avisos_url';
  select valor into v_secreto from private.config where clave = 'avisos_secreto';
  if v_url is null or v_secreto is null then return; end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using v_url, jsonb_build_object('Content-Type','application/json','x-avisos-secreto', v_secreto), '{}'::jsonb;
exception when others then
  raise warning 'No se pudo despachar avisos: %', sqlerrm;
end $$;

create function private.al_crear_aviso() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin perform private.despachar(); return null; end $$;
create trigger avisos_despachar after insert on public.avisos
  for each statement execute function private.al_crear_aviso();

-- Solo para la función enviar-avisos (service_role).
create function public.tomar_avisos() returns table (id uuid, nino_id uuid, tipo text, titulo text, cuerpo text, tokens text[])
language sql security definer set search_path = '' as $$
  with tomados as (
    update public.avisos a set enviado_at = now(), intentos = a.intentos + 1
    where a.id in (
      select x.id from public.avisos x
      where x.enviado_at is null and x.intentos < 3 and x.creado_at > now() - interval '1 hour'
      order by x.creado_at limit 100 for update skip locked)
    returning a.*
  )
  select t.id, t.nino_id, t.tipo, t.titulo, t.cuerpo,
         array(select d.token from private.dispositivos d
               where d.familia_id = t.familia_id and d.nino_id is not distinct from t.nino_id)
  from tomados t
$$;

create function public.cerrar_envio(p_fallidos uuid[], p_tokens_malos text[]) returns void
language sql security definer set search_path = '' as $$
  update public.avisos set enviado_at = null where id = any (p_fallidos);
  delete from private.dispositivos where token = any (p_tokens_malos);
$$;

-- ---------------------------------------------------------------- metas

create function private.revisar_metas(p_nino uuid, p_fecha date) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_total int; v_ok int; v_ini date; v_fin date; v_nino public.ninos; v_id uuid;
begin
  select * into v_nino from public.ninos where id = p_nino;
  for r in select * from public.recompensas
           where familia_id = v_nino.familia_id and activa and tipo = 'meta' and (nino_id is null or nino_id = p_nino)
  loop
    if r.periodo = 'dia' then v_ini := p_fecha; v_fin := p_fecha;
    elsif r.periodo = 'semana' then v_ini := date_trunc('week', p_fecha::timestamp)::date; v_fin := v_ini + 6;
    else v_ini := date_trunc('month', p_fecha::timestamp)::date; v_fin := (v_ini + interval '1 month - 1 day')::date;
    end if;
    select count(*), count(*) filter (where estado = 'aprobada') into v_total, v_ok
    from public.items i
    where i.nino_id = p_nino and i.fin between v_ini and v_fin
      and (i.periodo = 'dia' or r.periodo = 'mes' or i.periodo = r.periodo);
    if v_total > 0 and v_ok * 100 >= v_total * r.porcentaje then
      v_id := null;
      insert into public.canjes (familia_id, recompensa_id, nino_id, titulo, emoji, inicio)
      values (v_nino.familia_id, r.id, p_nino, r.titulo, r.emoji, v_ini)
      on conflict (recompensa_id, nino_id, inicio) do nothing returning id into v_id;
      if v_id is not null then
        perform private.avisar(v_nino.familia_id, p_nino, 'premio', '¡Lo lograste! ' || r.emoji, 'Ganaste: ' || r.titulo);
        perform private.avisar(v_nino.familia_id, null, 'premio', v_nino.nombre || ' ganó una recompensa', r.emoji || ' ' || r.titulo);
      end if;
    end if;
  end loop;
end $$;

create function private.aprobar(p_item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.items; v_titulo text;
begin
  update public.items set estado = 'aprobada', nota = null, hecha_at = coalesce(hecha_at, now())
    where id = p_item and estado <> 'aprobada' returning * into v;
  if not found then return; end if;
  select titulo into v_titulo from public.tareas where id = v.tarea_id;
  insert into public.movimientos (familia_id, nino_id, puntos, motivo, item_id)
    values (v.familia_id, v.nino_id, v.puntos, v_titulo, v.id) on conflict (item_id) do nothing;
  perform private.revisar_metas(v.nino_id, v.fin);
end $$;

-- ---------------------------------------------------------------- acciones del tutor

create function public.crear_familia(p_tutor text, p_familia text, p_zona text default 'America/Santiago') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_codigo text; letras text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Crea una cuenta con correo primero';
  end if;
  if private.mi_familia() is not null then return private.mi_familia(); end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zona) then p_zona := 'America/Santiago'; end if;
  loop
    b := extensions.gen_random_bytes(6);
    select string_agg(substr(letras, get_byte(b, i) % 31 + 1, 1), '') into v_codigo from generate_series(0, 5) i;
    exit when not exists (select 1 from public.familias where codigo = v_codigo);
  end loop;
  insert into public.familias (nombre, codigo, zona) values (trim(p_familia), v_codigo, p_zona) returning id into v_id;
  insert into public.tutores (user_id, familia_id, nombre) values (auth.uid(), v_id, trim(p_tutor));
  return v_id;
end $$;

create function public.guardar_nino(p_id uuid, p_nombre text, p_emoji text, p_color text, p_pin text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); v_id uuid := p_id;
begin
  if p_pin is not null and p_pin !~ '^[0-9]{4}$' then raise exception 'El PIN debe tener 4 números'; end if;
  if p_id is null then
    if p_pin is null then raise exception 'Elige un PIN de 4 números'; end if;
    insert into public.ninos (familia_id, nombre, emoji, color) values (f, trim(p_nombre), p_emoji, p_color) returning id into v_id;
  else
    update public.ninos set nombre = trim(p_nombre), emoji = p_emoji, color = p_color where id = p_id and familia_id = f;
    if not found then raise exception 'No encontré a ese niño'; end if;
  end if;
  if p_pin is not null then
    insert into private.pines (nino_id, hash) values (v_id, extensions.crypt(p_pin, extensions.gen_salt('bf')))
      on conflict (nino_id) do update set hash = excluded.hash, intentos = 0, bloqueado_hasta = null;
    delete from private.sesiones_nino where nino_id = v_id; -- con PIN nuevo hay que volver a entrar
    delete from private.dispositivos where nino_id = v_id;
  end if;
  return v_id;
end $$;

create function public.borrar_nino(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor();
begin
  delete from public.ninos where id = p_id and familia_id = f;
  update public.tareas t set activa = false
    where t.familia_id = f and t.activa and not exists (select 1 from public.tarea_ninos x where x.tarea_id = t.id);
end $$;

create function public.guardar_tarea(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); v_id uuid := (p ->> 'id')::uuid; v_ninos uuid[]; hoy date;
begin
  select (now() at time zone zona)::date into hoy from public.familias where id = f;
  select array_agg(n.id) into v_ninos from public.ninos n
    where n.familia_id = f and n.id::text in (select jsonb_array_elements_text(p -> 'ninos'));
  if v_ninos is null then raise exception 'Elige al menos un niño'; end if;
  if p ->> 'periodo' = 'dia' and (p ->> 'repite')::boolean and jsonb_array_length(p -> 'dias_semana') = 0 then
    raise exception 'Elige al menos un día';
  end if;
  if v_id is null then
    insert into public.tareas (familia_id, titulo, fecha_inicio) values (f, trim(p ->> 'titulo'), hoy) returning id into v_id;
  elsif not exists (select 1 from public.tareas where id = v_id and familia_id = f) then
    raise exception 'No encontré esa tarea';
  end if;
  update public.tareas set
    titulo = trim(p ->> 'titulo'), emoji = p ->> 'emoji', detalle = nullif(trim(p ->> 'detalle'), ''),
    puntos = (p ->> 'puntos')::int, periodo = p ->> 'periodo', repite = (p ->> 'repite')::boolean,
    dias_semana = array(select jsonb_array_elements_text(p -> 'dias_semana')::int),
    fecha_inicio = coalesce((p ->> 'fecha_inicio')::date, hoy), fecha_fin = (p ->> 'fecha_fin')::date,
    hora_desde = (p ->> 'hora_desde')::time, hora_hasta = (p ->> 'hora_hasta')::time,
    requiere_revision = (p ->> 'requiere_revision')::boolean, pide_foto = (p ->> 'pide_foto')::boolean, activa = true
  where id = v_id;
  delete from public.tarea_ninos where tarea_id = v_id;
  insert into public.tarea_ninos select v_id, unnest(v_ninos);
  delete from public.items where tarea_id = v_id and estado = 'pendiente' and cierra_at > now();
  perform private.generar_items(f);
  return v_id;
end $$;

create function public.borrar_tarea(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor();
begin
  update public.tareas set activa = false where id = p_id and familia_id = f;
  if not found then raise exception 'No encontré esa tarea'; end if;
  delete from public.items where tarea_id = p_id and estado = 'pendiente' and cierra_at > now();
end $$;

create function public.aprobar_items(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); r record;
begin
  for r in select i.id, i.nino_id, i.familia_id, i.puntos, t.titulo, t.emoji
           from public.items i join public.tareas t on t.id = i.tarea_id
           where i.id = any (p_ids) and i.familia_id = f and i.estado <> 'aprobada' for update of i
  loop
    perform private.avisar(r.familia_id, r.nino_id, 'aprobada', '¡Bien hecho! ' || r.emoji,
      r.titulo || case when r.puntos > 0 then ': +' || r.puntos || ' puntos' else '' end);
    perform private.aprobar(r.id);
  end loop;
end $$;

create function public.devolver_item(p_id uuid, p_nota text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); v public.items; v_titulo text;
begin
  update public.items set estado = 'pendiente', hecha_at = null, foto = null, nota = nullif(trim(p_nota), ''),
      cierra_at = greatest(cierra_at, now() + interval '12 hours') -- que alcance a corregirla
    where id = p_id and familia_id = f and estado = 'enviada' returning * into v;
  if not found then return; end if;
  select titulo into v_titulo from public.tareas where id = v.tarea_id;
  perform private.avisar(f, v.nino_id, 'devuelta', 'Falta un poquito: ' || v_titulo, coalesce(v.nota, 'Revísala y vuelve a marcarla.'));
end $$;

create function public.resolver_canje(p_id uuid, p_entregar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); v public.canjes;
begin
  update public.canjes set estado = case when p_entregar then 'entregada' else 'cancelada' end, resuelto_at = now()
    where id = p_id and familia_id = f and estado = 'pendiente' returning * into v;
  if not found then return; end if;
  if p_entregar then
    perform private.avisar(f, v.nino_id, 'entregada', '¡A disfrutar! ' || v.emoji, v.titulo);
  else
    if v.costo > 0 then
      insert into public.movimientos (familia_id, nino_id, puntos, motivo) values (f, v.nino_id, v.costo, 'Devolución: ' || v.titulo);
    end if;
    perform private.avisar(f, v.nino_id, 'cancelada', 'Esta vez no se pudo: ' || v.titulo,
      case when v.costo > 0 then 'Te devolvimos tus ' || v.costo || ' puntos.' else 'Conversa con tu tutor.' end);
  end if;
end $$;

create function public.dar_puntos(p_nino uuid, p_puntos int, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.exigir_tutor(); m text := coalesce(nullif(trim(p_motivo), ''), 'Puntos extra');
begin
  if p_puntos not between 1 and 1000 then raise exception 'Los puntos van de 1 a 1000'; end if;
  if not exists (select 1 from public.ninos where id = p_nino and familia_id = f) then raise exception 'No encontré a ese niño'; end if;
  insert into public.movimientos (familia_id, nino_id, puntos, motivo) values (f, p_nino, p_puntos, m);
  perform private.avisar(f, p_nino, 'extra', '¡+' || p_puntos || ' puntos! 🌟', m);
end $$;

-- ---------------------------------------------------------------- acciones del niño

create function public.ver_familia(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', f.nombre, 'ninos', coalesce((
    select jsonb_agg(jsonb_build_object('id', n.id, 'nombre', coalesce(n.apodo, n.nombre), 'emoji', n.emoji, 'color', n.color) order by n.creado_at)
    from public.ninos n where n.familia_id = f.id), '[]'::jsonb))
  from public.familias f where f.codigo = upper(trim(p_codigo))
$$;

create function public.entrar_nino(p_codigo text, p_nino uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v private.pines;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select p.* into v from private.pines p
    join public.ninos n on n.id = p.nino_id join public.familias f on f.id = n.familia_id
    where n.id = p_nino and f.codigo = upper(trim(p_codigo)) for update of p;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontré esa familia'); end if;
  if v.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'error', 'Muchos intentos. Espera unos minutos o pide ayuda a tu tutor.');
  end if;
  if extensions.crypt(p_pin, v.hash) <> v.hash then
    update private.pines set
      intentos = case when v.intentos >= 4 then 0 else v.intentos + 1 end,
      bloqueado_hasta = case when v.intentos >= 4 then now() + interval '15 minutes' end
      where nino_id = p_nino;
    return jsonb_build_object('ok', false, 'error', 'Ese PIN no es. Prueba otra vez.');
  end if;
  update private.pines set intentos = 0, bloqueado_hasta = null where nino_id = p_nino;
  insert into private.sesiones_nino (user_id, nino_id) values (auth.uid(), p_nino)
    on conflict (user_id) do update set nino_id = excluded.nino_id;
  return jsonb_build_object('ok', true);
end $$;

create function public.editar_mi_perfil(p_apodo text, p_emoji text, p_color text) returns void
language sql security definer set search_path = '' as $$
  update public.ninos set apodo = nullif(trim(p_apodo), ''), emoji = p_emoji, color = p_color where id = private.exigir_nino()
$$;

create function public.completar_item(p_id uuid, p_foto text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare n uuid := private.exigir_nino(); v public.items; t public.tareas; v_nombre text; hoy date;
begin
  select * into v from public.items where id = p_id and nino_id = n for update;
  if not found then raise exception 'Esa tarea ya no está'; end if;
  if v.estado <> 'pendiente' then return v.estado; end if;
  select (now() at time zone zona)::date into hoy from public.familias where id = v.familia_id;
  if v.inicio > hoy then raise exception 'Esa tarea todavía no empieza'; end if;
  if v.cierra_at <= now() then raise exception 'Esa tarea ya se cerró'; end if;
  select * into t from public.tareas where id = v.tarea_id;
  if t.pide_foto and p_foto is null then raise exception 'Esta tarea necesita una foto'; end if;
  if p_foto is not null and p_foto not like v.familia_id || '/' || n || '/%' then raise exception 'Foto no válida'; end if;
  select nombre into v_nombre from public.ninos where id = n;
  update public.items set estado = 'enviada', hecha_at = now(), foto = p_foto where id = p_id;
  if t.requiere_revision then
    perform private.avisar(v.familia_id, null, 'completada', v_nombre || ' completó una tarea', t.emoji || ' ' || t.titulo || '. Tócala para revisarla.');
    return 'enviada';
  end if;
  perform private.avisar(v.familia_id, null, 'completada', v_nombre || ' completó una tarea', t.emoji || ' ' || t.titulo);
  perform private.aprobar(p_id);
  return 'aprobada';
end $$;

create function public.deshacer_item(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.items set estado = 'pendiente', hecha_at = null, foto = null
  where id = p_id and nino_id = private.exigir_nino() and estado = 'enviada' and cierra_at > now()
$$;

create function public.canjear(p_recompensa uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare n uuid := private.exigir_nino(); v_nino public.ninos; r public.recompensas; saldo int;
begin
  select * into v_nino from public.ninos where id = n for update; -- evita gastar dos veces los mismos puntos
  select * into r from public.recompensas where id = p_recompensa and familia_id = v_nino.familia_id
    and activa and tipo = 'puntos' and (nino_id is null or nino_id = n);
  if not found then raise exception 'Esa recompensa ya no está'; end if;
  select coalesce(sum(puntos), 0) into saldo from public.movimientos where nino_id = n;
  if saldo < r.costo then raise exception 'Te faltan % puntos', r.costo - saldo; end if;
  insert into public.movimientos (familia_id, nino_id, puntos, motivo) values (r.familia_id, n, -r.costo, 'Canje: ' || r.titulo);
  insert into public.canjes (familia_id, recompensa_id, nino_id, titulo, emoji, costo) values (r.familia_id, r.id, n, r.titulo, r.emoji, r.costo);
  perform private.avisar(r.familia_id, null, 'canje', v_nino.nombre || ' quiere canjear puntos', r.emoji || ' ' || r.titulo || ' (' || r.costo || ' puntos)');
end $$;

-- ---------------------------------------------------------------- teléfonos

create function public.registrar_dispositivo(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := private.mi_familia(); n uuid;
begin
  if length(p_token) not between 20 and 4096 then raise exception 'Token no válido'; end if;
  if f is null then n := private.exigir_nino(); f := private.familia_de_nino(); end if;
  delete from private.dispositivos where token = p_token and familia_id <> f;
  insert into private.dispositivos (token, familia_id, nino_id) values (p_token, f, n)
    on conflict (token, nino_id) do update set actualizado_at = now();
end $$;

create function public.salir_dispositivo(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is not null then
    if private.mi_familia() is not null then
      delete from private.dispositivos where token = p_token and familia_id = private.mi_familia() and nino_id is null;
    else
      delete from private.dispositivos where token = p_token and nino_id = private.mi_nino();
    end if;
  end if;
  delete from private.sesiones_nino where user_id = auth.uid();
end $$;

-- ---------------------------------------------------------------- reloj: corre cada minuto

create function private.tick() returns void
language plpgsql security definer set search_path = '' as $$
declare f record; n record; r record; ahora timestamp; hoy date; v_total int; v_lista text; v_ayer text;
begin
  for f in select * from public.familias loop
    ahora := now() at time zone f.zona; hoy := ahora::date;

    if f.items_hasta is null or f.items_hasta < (date_trunc('month', hoy) + interval '1 month - 1 day')::date
       or f.items_hasta < hoy + 14 then
      perform private.generar_items(f.id);
    end if;

    -- Resumen de la mañana
    if f.ultima_manana is distinct from hoy and ahora::time >= f.hora_manana and ahora < hoy + f.hora_manana + interval '3 hours' then
      update public.familias set ultima_manana = hoy where id = f.id;
      for n in select * from public.ninos where familia_id = f.id loop
        select count(*), string_agg(t.emoji || ' ' || t.titulo, ', ' order by i.vence_at, t.titulo) into v_total, v_lista
          from public.items i join public.tareas t on t.id = i.tarea_id
          where i.nino_id = n.id and i.estado = 'pendiente' and i.inicio <= hoy and i.fin >= hoy;
        if v_total > 0 then
          perform private.avisar(f.id, n.id, 'manana', '¡Buenos días, ' || coalesce(n.apodo, n.nombre) || '! ' || n.emoji,
            case when v_total = 1 then 'Hoy tienes 1 tarea: ' else 'Hoy tienes ' || v_total || ' tareas: ' end || left(v_lista, 400));
        end if;
      end loop;
      select string_agg(x.nombre || ' ' || x.ok || ' de ' || x.total, ' · ' order by x.nombre) into v_ayer from (
        select ni.nombre, count(*) as total, count(*) filter (where i.estado <> 'pendiente') as ok
        from public.items i join public.ninos ni on ni.id = i.nino_id
        where i.familia_id = f.id and i.fin = hoy - 1 group by ni.id, ni.nombre) x;
      if v_ayer is not null then perform private.avisar(f.id, null, 'resumen', 'Así les fue ayer', v_ayer); end if;
    end if;

    -- Lo que queda pendiente al final de la tarde
    if f.ultima_tarde is distinct from hoy and ahora::time >= f.hora_tarde and ahora < hoy + f.hora_tarde + interval '1 hour' then
      update public.familias set ultima_tarde = hoy where id = f.id;
      for n in select * from public.ninos where familia_id = f.id loop
        select count(*), string_agg(t.emoji || ' ' || t.titulo, ', ' order by t.titulo) into v_total, v_lista
          from public.items i join public.tareas t on t.id = i.tarea_id
          where i.nino_id = n.id and i.estado = 'pendiente' and i.fin = hoy;
        if v_total > 0 then
          perform private.avisar(f.id, n.id, 'tarde', case when v_total = 1 then 'Te queda 1 tarea' else 'Te quedan ' || v_total || ' tareas' end,
            left(v_lista, 400) || '. ¡Todavía alcanzas!');
        end if;
      end loop;
    end if;
  end loop;

  -- Tareas con hora: al empezar, 30 minutos antes de terminar y al pasarse la hora
  for r in
    update public.items i set aviso_inicio_at = now() from public.tareas t
    where t.id = i.tarea_id and i.estado = 'pendiente' and i.aviso_inicio_at is null
      and i.empieza_at <= now() and i.empieza_at > now() - interval '10 minutes'
    returning i.*, t.titulo, t.emoji, t.hora_hasta
  loop
    perform private.avisar(r.familia_id, r.nino_id, 'inicio', 'Es hora: ' || r.titulo || ' ' || r.emoji,
      case when r.hora_hasta is null then '¡Tú puedes!' else 'Tienes hasta las ' || to_char(r.hora_hasta, 'HH24:MI') || '.' end);
  end loop;
  for r in
    update public.items i set aviso_pronto_at = now() from public.tareas t
    where t.id = i.tarea_id and i.estado = 'pendiente' and i.aviso_pronto_at is null and t.hora_hasta is not null
      and i.vence_at > now() and i.vence_at <= now() + interval '30 minutes'
      and (i.empieza_at is null or i.empieza_at < now() - interval '10 minutes')
    returning i.*, t.titulo, t.emoji, t.hora_hasta
  loop
    perform private.avisar(r.familia_id, r.nino_id, 'pronto', 'Queda poco: ' || r.titulo || ' ' || r.emoji,
      'Termina a las ' || to_char(r.hora_hasta, 'HH24:MI') || '.');
  end loop;
  for r in
    update public.items i set aviso_vencida_at = now() from public.tareas t, public.ninos ni
    where t.id = i.tarea_id and ni.id = i.nino_id and i.estado = 'pendiente' and i.aviso_vencida_at is null and t.hora_hasta is not null
      and i.vence_at <= now() and i.vence_at > now() - interval '1 hour'
    returning i.*, t.titulo, t.emoji, ni.nombre
  loop
    perform private.avisar(r.familia_id, r.nino_id, 'vencida', 'Se pasó la hora: ' || r.titulo || ' ' || r.emoji, 'Todavía puedes hacerla hoy.');
    perform private.avisar(r.familia_id, null, 'vencida', r.nombre || ' no alcanzó a hacer una tarea', r.emoji || ' ' || r.titulo);
  end loop;

  delete from public.avisos where creado_at < now() - interval '60 days';
  if exists (select 1 from public.avisos where enviado_at is null and intentos between 1 and 2 and creado_at > now() - interval '1 hour') then
    perform private.despachar(); -- reintentos
  end if;
end $$;

-- ---------------------------------------------------------------- quién puede llamar a qué

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.mi_familia(), private.mi_nino(), private.familia_de_nino() to authenticated;
grant execute on function public.crear_familia(text, text, text), public.guardar_nino(uuid, text, text, text, text),
  public.borrar_nino(uuid), public.guardar_tarea(jsonb), public.borrar_tarea(uuid), public.aprobar_items(uuid[]),
  public.devolver_item(uuid, text), public.resolver_canje(uuid, boolean), public.dar_puntos(uuid, int, text),
  public.editar_mi_perfil(text, text, text),
  public.ver_familia(text), public.entrar_nino(text, uuid, text), public.completar_item(uuid, text),
  public.deshacer_item(uuid), public.canjear(uuid), public.registrar_dispositivo(text), public.salir_dispositivo(text)
  to authenticated;
grant execute on function public.tomar_avisos(), public.cerrar_envio(uuid[], text[]) to service_role;
