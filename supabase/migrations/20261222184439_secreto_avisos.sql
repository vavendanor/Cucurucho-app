-- La base genera el secreto con que llama a la función enviar-avisos, y la función lo verifica contra la base.
insert into private.config values ('avisos_secreto', encode(extensions.gen_random_bytes(32), 'hex')) on conflict do nothing;

create function public.aviso_autorizado(p_secreto text) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.config where clave = 'avisos_secreto' and valor = p_secreto) $$;
revoke execute on function public.aviso_autorizado(text) from public, anon, authenticated;
grant execute on function public.aviso_autorizado(text) to service_role;
