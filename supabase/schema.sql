-- ============================================================
-- Cata de Vinos — esquema para Supabase
-- Pega este archivo entero en el SQL Editor de tu proyecto Supabase.
-- ANTES de ejecutarlo, cambia la clave del grupo al final del archivo.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tablas ----------

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index if not exists members_name_unique on members (lower(trim(name)));

create table if not exists tastings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 80),
  date date not null default current_date,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid references members (id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
-- Solo una cata abierta a la vez
create unique index if not exists tastings_one_open on tastings (status) where status = 'open';

create table if not exists wines (
  id uuid primary key default gen_random_uuid(),
  tasting_id uuid not null references tastings (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  winery text,
  vintage int check (vintage between 1800 and 2200),
  type text check (type in ('tinto', 'blanco', 'rosado', 'espumoso', 'dulce', 'otro')),
  price numeric(8, 2) check (price >= 0),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists wines_tasting on wines (tasting_id);

create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  wine_id uuid not null references wines (id) on delete cascade,
  member_id uuid not null references members (id) on delete cascade,
  score numeric(2, 1) not null check (score between 0 and 5 and score * 2 = floor(score * 2)),
  comment text check (length(comment) <= 500),
  updated_at timestamptz not null default now(),
  unique (wine_id, member_id)
);

-- Sesiones (móviles) que han introducido la clave correcta
create table if not exists allowed_users (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);

-- Clave del grupo (una sola fila). Ningún cliente puede leerla.
create table if not exists group_secret (
  id int primary key default 1 check (id = 1),
  key text not null
);

-- ---------- Funciones de acceso ----------

create or replace function is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from allowed_users where user_id = auth.uid())
$$;

create or replace function join_group(p_key text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if not exists (select 1 from group_secret where key = p_key) then
    return false;
  end if;
  insert into allowed_users (user_id) values (auth.uid()) on conflict do nothing;
  return true;
end $$;

revoke all on function join_group(text) from public;
revoke all on function is_allowed() from public;
grant execute on function join_group(text) to anon, authenticated;
grant execute on function is_allowed() to anon, authenticated;

-- ---------- Bloqueo de escrituras en catas cerradas ----------

create or replace function block_closed_writes() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_tasting uuid;
  v_status text;
  v_row record;
begin
  v_row := case when tg_op = 'DELETE' then old else new end;
  if tg_table_name = 'wines' then
    v_tasting := v_row.tasting_id;
  else
    select tasting_id into v_tasting from wines where id = v_row.wine_id;
  end if;
  select status into v_status from tastings where id = v_tasting;
  -- Si la cata ya no existe (borrado en cascada) se permite
  if v_status = 'closed' then
    raise exception 'La cata está cerrada';
  end if;
  -- Al mover un vino de cata, comprobar también la cata de origen
  if tg_op = 'UPDATE' and tg_table_name = 'wines' then
    if old.tasting_id <> new.tasting_id
       and (select status from tastings where id = old.tasting_id) = 'closed' then
      raise exception 'La cata está cerrada';
    end if;
  end if;
  return v_row;
end $$;

drop trigger if exists wines_block_closed on wines;
create trigger wines_block_closed before insert or update or delete on wines
  for each row execute function block_closed_writes();

drop trigger if exists ratings_block_closed on ratings;
create trigger ratings_block_closed before insert or update or delete on ratings
  for each row execute function block_closed_writes();

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ratings_touch on ratings;
create trigger ratings_touch before update on ratings
  for each row execute function touch_updated_at();

-- ---------- Seguridad por filas (RLS) ----------

alter table members enable row level security;
alter table tastings enable row level security;
alter table wines enable row level security;
alter table ratings enable row level security;
alter table allowed_users enable row level security;
alter table group_secret enable row level security;

drop policy if exists members_all on members;
create policy members_all on members for all to authenticated using (is_allowed()) with check (is_allowed());
drop policy if exists tastings_all on tastings;
create policy tastings_all on tastings for all to authenticated using (is_allowed()) with check (is_allowed());
drop policy if exists wines_all on wines;
create policy wines_all on wines for all to authenticated using (is_allowed()) with check (is_allowed());
drop policy if exists ratings_all on ratings;
create policy ratings_all on ratings for all to authenticated using (is_allowed()) with check (is_allowed());
-- allowed_users y group_secret: sin políticas → inaccesibles desde el cliente

grant select, insert, update, delete on members, tastings, wines, ratings to authenticated;
revoke all on allowed_users, group_secret from anon, authenticated;

-- ---------- Tiempo real ----------

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table members, tastings, wines, ratings;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ---------- Clave del grupo ----------
-- CAMBIA 'CAMBIA-ESTA-CLAVE' por la clave que compartirás con tu grupo.
-- Para cambiarla más tarde: update group_secret set key = 'nueva-clave';
insert into group_secret (id, key) values (1, 'CAMBIA-ESTA-CLAVE') on conflict (id) do nothing;
