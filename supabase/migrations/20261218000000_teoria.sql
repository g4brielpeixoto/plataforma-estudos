-- Teoria: cursos de videoaula, as aulas de cada curso e as partes de cada aula (2.1, 2.2…).
-- Cada parte tem um "assistida"; o progresso é calculado no app.

create table public.teoria_cursos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 200),
  disciplina_id uuid references public.disciplinas(id) on delete set null,
  ordem integer not null default 0 check (ordem >= 0),
  criado_em timestamptz not null default now()
);
create index teoria_cursos_user_idx on public.teoria_cursos (user_id, ordem);

create table public.teoria_aulas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  curso_id uuid not null references public.teoria_cursos(id) on delete cascade,
  ordem integer not null default 0 check (ordem >= 0),
  nome text not null check (char_length(trim(nome)) between 1 and 200),
  criado_em timestamptz not null default now()
);
create index teoria_aulas_user_idx on public.teoria_aulas (user_id);
create index teoria_aulas_curso_idx on public.teoria_aulas (curso_id, ordem);

create table public.teoria_partes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  aula_id uuid not null references public.teoria_aulas(id) on delete cascade,
  ordem integer not null default 0 check (ordem >= 0),
  nome text not null check (char_length(trim(nome)) between 1 and 200),
  duracao_segundos integer check (duracao_segundos is null or duracao_segundos between 1 and 86400),
  assistida boolean not null default false,
  assistida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index teoria_partes_user_idx on public.teoria_partes (user_id);
create index teoria_partes_aula_idx on public.teoria_partes (aula_id, ordem);

alter table public.teoria_cursos enable row level security;
alter table public.teoria_aulas enable row level security;
alter table public.teoria_partes enable row level security;

create policy teoria_cursos_dono on public.teoria_cursos for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.usuario_ativo()))
  with check (
    user_id = (select auth.uid()) and (select privado.usuario_ativo())
    and (disciplina_id is null or exists (select 1 from public.disciplinas d where d.id = disciplina_id and d.user_id = (select auth.uid())))
  );

create policy teoria_aulas_dono on public.teoria_aulas for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.usuario_ativo()))
  with check (
    user_id = (select auth.uid()) and (select privado.usuario_ativo())
    and exists (select 1 from public.teoria_cursos c where c.id = curso_id and c.user_id = (select auth.uid()))
  );

create policy teoria_partes_dono on public.teoria_partes for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.usuario_ativo()))
  with check (
    user_id = (select auth.uid()) and (select privado.usuario_ativo())
    and exists (select 1 from public.teoria_aulas a where a.id = aula_id and a.user_id = (select auth.uid()))
  );
