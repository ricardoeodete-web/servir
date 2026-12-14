-- =====================================================================
-- SERVIR · Esquema completo do banco (Supabase / PostgreSQL)
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run.
-- Pode rodar de novo sem medo: usa "if not exists" e recria as regras.
-- =====================================================================

-- ---------- 1. Perfis de acesso (ligados ao login do Supabase) ----------
create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  email          text,
  name           text,
  title          text,
  role           text not null default 'volunteer' check (role in ('master','leader','volunteer')),
  volunteer_id   text,
  department_ids text[] not null default '{}',
  created_at     timestamptz not null default now()
);

-- ---------- 2. Tabelas de dados ----------
-- Cada tabela guarda o registro completo em "data" (jsonb) e tem colunas
-- próprias só onde as regras de acesso precisam (event_id, volunteer_id).
do $$
declare t text;
begin
  foreach t in array array[
    'app_settings','departments','positions','teams','tags',
    'volunteers','volunteer_notes','events','songs','global_songs','notifications'
  ] loop
    execute format(
      'create table if not exists public.%I (
         id text primary key,
         data jsonb not null default ''{}''::jsonb,
         updated_at timestamptz not null default now()
       )', t);
  end loop;
end $$;

create table if not exists public.assignments (
  id           text primary key,
  event_id     text not null,
  volunteer_id text not null,
  data         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);
create table if not exists public.swaps (
  id           text primary key,
  event_id     text not null,
  volunteer_id text not null,
  data         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);
create table if not exists public.moods (
  id           text primary key,
  volunteer_id text not null,
  data         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);

create index if not exists assignments_event_idx     on public.assignments (event_id);
create index if not exists assignments_volunteer_idx on public.assignments (volunteer_id);
create index if not exists swaps_event_idx           on public.swaps (event_id);
create index if not exists moods_volunteer_idx       on public.moods (volunteer_id);

insert into public.app_settings (id, data) values ('main', '{}'::jsonb)
on conflict (id) do nothing;

-- ---------- 3. Funções auxiliares ----------
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.app_volunteer_id() returns text
language sql stable security definer set search_path = public as $$
  select volunteer_id from public.profiles where id = auth.uid()
$$;

create or replace function public.app_is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('master','leader') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.app_is_master() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'master' from public.profiles where id = auth.uid()), false)
$$;

-- Liberado quando o administrador marca "Liberar acesso ao cronograma/repertório".
create or replace function public.app_volunteer_schedule_access() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (data->>'volunteerScheduleAccess')::boolean from public.app_settings where id = 'main'), false)
$$;

-- ---------- 4. Atualiza "updated_at" automaticamente ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'app_settings','departments','positions','teams','tags','volunteers','volunteer_notes',
    'events','songs','global_songs','notifications','assignments','swaps','moods'
  ] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$I', t);
    execute format(
      'create trigger touch_%1$s before insert or update on public.%1$I
       for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------- 5. Novo usuário: cria o perfil ----------
-- O PRIMEIRO usuário que se cadastrar vira administrador master.
-- Os demais entram como voluntário e são ligados ao cadastro de voluntário
-- que tiver o mesmo e-mail (se existir).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
  vol_id text;
  vol_name text;
begin
  select not exists (select 1 from public.profiles) into first_user;
  select id, data->>'name' into vol_id, vol_name
    from public.volunteers
   where lower(data->>'email') = lower(new.email)
   limit 1;

  insert into public.profiles (id, email, name, title, role, volunteer_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', vol_name, split_part(new.email, '@', 1)),
    case when first_user then 'Administrador Master' else 'Voluntário' end,
    case when first_user then 'master' else 'volunteer' end,
    vol_id
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Quando um voluntário é cadastrado/atualizado com e-mail de uma conta já
-- existente, liga a conta ao cadastro.
create or replace function public.link_profile_to_volunteer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.data->>'email', '') <> '' then
    update public.profiles
       set volunteer_id = new.id
     where volunteer_id is null
       and lower(email) = lower(new.data->>'email');
  end if;
  return new;
end $$;

drop trigger if exists link_profile_on_volunteer on public.volunteers;
create trigger link_profile_on_volunteer
  after insert or update on public.volunteers
  for each row execute function public.link_profile_to_volunteer();

-- ---------- 6. Proteções: o voluntário só altera o que lhe cabe ----------
-- Voluntário editando o próprio cadastro NÃO muda funções, etapa, pontos etc.
create or replace function public.protect_volunteer_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  protected text[] := array[
    'departmentIds','positionIds','tags','stage','active','points','joinedAt','roleStatus'
  ];
begin
  if public.app_is_staff() then
    return new;
  end if;
  new.data := (new.data - protected)
           || coalesce((select jsonb_object_agg(key, value)
                          from jsonb_each(old.data)
                         where key = any(protected)), '{}'::jsonb);
  return new;
end $$;

drop trigger if exists protect_volunteer on public.volunteers;
create trigger protect_volunteer
  before update on public.volunteers
  for each row execute function public.protect_volunteer_row();

-- Voluntário só muda o STATUS da própria escala (confirmar, recusar, check-in).
create or replace function public.protect_assignment_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.app_is_staff() then
    return new;
  end if;
  new.event_id := old.event_id;
  new.volunteer_id := old.volunteer_id;
  new.data := old.data || jsonb_build_object('status', new.data->'status');
  return new;
end $$;

drop trigger if exists protect_assignment on public.assignments;
create trigger protect_assignment
  before update on public.assignments
  for each row execute function public.protect_assignment_row();

-- Ninguém (exceto o master) muda o próprio papel de acesso.
create or replace function public.protect_profile_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.app_is_master() then
    return new;
  end if;
  new.role := old.role;
  new.volunteer_id := old.volunteer_id;
  new.department_ids := old.department_ids;
  new.email := old.email;
  return new;
end $$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_row();

-- ---------- 7. Regras de acesso (Row Level Security) ----------
do $$
declare t text; p record;
begin
  foreach t in array array[
    'profiles','app_settings','departments','positions','teams','tags','volunteers',
    'volunteer_notes','events','songs','global_songs','notifications','assignments','swaps','moods'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy if exists %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.app_is_staff());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.app_is_master())
  with check (id = auth.uid() or public.app_is_master());

-- Tabelas que todo usuário logado lê e só a liderança altera
do $$
declare t text;
begin
  foreach t in array array['departments','positions','teams','tags'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated
                    using (public.app_is_staff()) with check (public.app_is_staff())', t);
  end loop;
end $$;

-- Configurações: todos leem, só o master altera
create policy settings_select on public.app_settings for select to authenticated using (true);
create policy settings_write  on public.app_settings for all to authenticated
  using (public.app_is_master()) with check (public.app_is_master());

-- Voluntários: todos leem; liderança altera tudo; cada um edita o próprio cadastro
create policy volunteers_select on public.volunteers for select to authenticated using (true);
create policy volunteers_staff  on public.volunteers for all to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());
create policy volunteers_self   on public.volunteers for update to authenticated
  using (id = public.app_volunteer_id()) with check (id = public.app_volunteer_id());

-- Observações internas: só liderança
create policy vnotes_staff on public.volunteer_notes for all to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());

-- Eventos: todos leem; liderança altera; voluntário só se o acesso ao cronograma estiver liberado
create policy events_select on public.events for select to authenticated using (true);
create policy events_staff  on public.events for all to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());
create policy events_volunteer_update on public.events for update to authenticated
  using (public.app_volunteer_schedule_access()) with check (public.app_volunteer_schedule_access());

-- Escalados: todos leem; liderança altera; voluntário atualiza só a própria linha
create policy assignments_select on public.assignments for select to authenticated using (true);
create policy assignments_staff  on public.assignments for all to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());
create policy assignments_self   on public.assignments for update to authenticated
  using (volunteer_id = public.app_volunteer_id()) with check (volunteer_id = public.app_volunteer_id());

-- Pedidos de troca: todos leem; voluntário cria os próprios; liderança decide
create policy swaps_select on public.swaps for select to authenticated using (true);
create policy swaps_staff  on public.swaps for all to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());
create policy swaps_self_insert on public.swaps for insert to authenticated
  with check (volunteer_id = public.app_volunteer_id());

-- Cuidado (humor): voluntário vê e cria só o seu; liderança vê todos
create policy moods_select on public.moods for select to authenticated
  using (public.app_is_staff() or volunteer_id = public.app_volunteer_id());
create policy moods_insert on public.moods for insert to authenticated
  with check (public.app_is_staff() or volunteer_id = public.app_volunteer_id());
create policy moods_staff_update on public.moods for update to authenticated
  using (public.app_is_staff()) with check (public.app_is_staff());
create policy moods_staff_delete on public.moods for delete to authenticated
  using (public.app_is_staff());

-- Notificações: todos leem, criam e marcam como lida
create policy notifications_select on public.notifications for select to authenticated using (true);
create policy notifications_insert on public.notifications for insert to authenticated with check (true);
create policy notifications_update on public.notifications for update to authenticated using (true) with check (true);
create policy notifications_delete on public.notifications for delete to authenticated using (public.app_is_staff());

-- Músicas: todos leem; liderança altera; voluntário só com acesso ao repertório liberado
do $$
declare t text;
begin
  foreach t in array array['songs','global_songs'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy %1$s_staff on public.%1$I for all to authenticated
                    using (public.app_is_staff()) with check (public.app_is_staff())', t);
    execute format('create policy %1$s_volunteer on public.%1$I for all to authenticated
                    using (public.app_volunteer_schedule_access()) with check (public.app_volunteer_schedule_access())', t);
  end loop;
end $$;

-- ---------- 8. Permissões de uso da API ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Pronto! Depois de rodar: crie sua conta no app (o primeiro cadastro vira master).
