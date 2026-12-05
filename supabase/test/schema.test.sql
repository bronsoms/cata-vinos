\set ON_ERROR_STOP on
-- Helper: ejecuta SQL como usuario autenticado con uid dado y espera error
create or replace function pg_temp.expect_error(p_sql text, p_like text default '%') returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm not like p_like then raise exception 'error inesperado: % (esperaba %)', sqlerrm, p_like; end if;
    return;
  end;
  raise exception 'se esperaba error y no lo hubo: %', p_sql;
end $$;
grant execute on function pg_temp.expect_error(text, text) to authenticated;

set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

-- Sin unirse: no se ve nada y no se puede escribir
do $$ begin
  if (select count(*) from tastings) <> 0 then raise exception 'tastings visible sin unirse'; end if;
end $$;
select pg_temp.expect_error($q$insert into members(name) values ('Intruso')$q$);

-- Clave mala
do $$ begin
  if join_group('mala') then raise exception 'join_group aceptó clave mala'; end if;
  if is_allowed() then raise exception 'is_allowed true tras clave mala'; end if;
end $$;
-- Clave buena
do $$ begin
  if not join_group('CAMBIA-ESTA-CLAVE') then raise exception 'join_group rechazó clave buena'; end if;
  if not is_allowed() then raise exception 'is_allowed false tras unirse'; end if;
end $$;
-- El secreto no es legible
select pg_temp.expect_error('select * from group_secret');

-- Miembros: nombre único sin mayúsculas
insert into members(id, name) values ('10000000-0000-0000-0000-000000000001', 'Ana');
select pg_temp.expect_error($q$insert into members(name) values ('ana')$q$, '%duplicate%');
insert into members(id, name) values ('10000000-0000-0000-0000-000000000002', 'Luis');

-- Solo una cata abierta
insert into tastings(id, title, date, status) values ('20000000-0000-0000-0000-000000000001', 'Cata 1', '2026-12-01', 'open');
select pg_temp.expect_error($q$insert into tastings(title, date, status) values ('Cata 2', '2026-12-02', 'open')$q$, '%duplicate%');

insert into wines(id, tasting_id, name, type) values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Protos', 'tinto');
select pg_temp.expect_error($q$insert into wines(tasting_id, name, type) values ('20000000-0000-0000-0000-000000000001', 'X', 'verde')$q$);

-- Notas válidas e inválidas
insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 3.5)
  on conflict (wine_id, member_id) do update set score = excluded.score;
insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 4)
  on conflict (wine_id, member_id) do update set score = excluded.score;
do $$ begin
  if (select count(*) from ratings) <> 1 then raise exception 'upsert duplicó filas'; end if;
  if (select score from ratings) <> 4 then raise exception 'upsert no actualizó'; end if;
end $$;
select pg_temp.expect_error($q$insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 3.3)$q$);
select pg_temp.expect_error($q$insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 5.5)$q$);
select pg_temp.expect_error($q$insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', -0.5)$q$);
insert into ratings(wine_id, member_id, score) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 0);

-- Cerrar cata: no se puede escribir en ratings ni wines
update tastings set status = 'closed', closed_at = now() where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.expect_error($q$update ratings set score = 1$q$, '%La cata está cerrada%');
select pg_temp.expect_error($q$delete from ratings$q$, '%La cata está cerrada%');
select pg_temp.expect_error($q$insert into wines(tasting_id, name) values ('20000000-0000-0000-0000-000000000001', 'Otro')$q$, '%La cata está cerrada%');
select pg_temp.expect_error($q$update wines set name = 'X'$q$, '%La cata está cerrada%');

-- Otra cata se puede abrir ahora
insert into tastings(title, date, status) values ('Cata 2', '2026-12-02', 'open');

-- Borrar cata cerrada borra en cascada
delete from tastings where id = '20000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from ratings) <> 0 then raise exception 'cascade ratings falló'; end if;
end $$;

-- Otro usuario anónimo no unido no ve nada
select set_config('test.uid', '00000000-0000-0000-0000-000000000099', false);
do $$ begin
  if (select count(*) from tastings) <> 0 then raise exception 'otro usuario ve catas'; end if;
end $$;

reset role;
select 'ALL SQL TESTS PASSED';
