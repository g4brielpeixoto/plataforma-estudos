-- Teoria: módulos entre o curso e as aulas (Curso → Módulo → Aula → Partes).
-- A aula pode ficar sem módulo (aulas cadastradas antes dos módulos continuam valendo).

create table public.teoria_modulos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  curso_id uuid not null references public.teoria_cursos(id) on delete cascade,
  ordem integer not null default 0 check (ordem >= 0),
  nome text not null check (char_length(trim(nome)) between 1 and 200),
  criado_em timestamptz not null default now()
);
create index teoria_modulos_user_idx on public.teoria_modulos (user_id);
create index teoria_modulos_curso_idx on public.teoria_modulos (curso_id, ordem);

alter table public.teoria_modulos enable row level security;
create policy teoria_modulos_dono on public.teoria_modulos for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.usuario_ativo()))
  with check (
    user_id = (select auth.uid()) and (select privado.usuario_ativo())
    and exists (select 1 from public.teoria_cursos c where c.id = curso_id and c.user_id = (select auth.uid()))
  );

-- apagar o módulo apaga as aulas dele
alter table public.teoria_aulas add column modulo_id uuid references public.teoria_modulos(id) on delete cascade;
create index teoria_aulas_modulo_idx on public.teoria_aulas (modulo_id);

drop policy teoria_aulas_dono on public.teoria_aulas;
create policy teoria_aulas_dono on public.teoria_aulas for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.usuario_ativo()))
  with check (
    user_id = (select auth.uid()) and (select privado.usuario_ativo())
    and exists (select 1 from public.teoria_cursos c where c.id = curso_id and c.user_id = (select auth.uid()))
    and (modulo_id is null or exists (
      select 1 from public.teoria_modulos m
      where m.id = modulo_id and m.curso_id = teoria_aulas.curso_id and m.user_id = (select auth.uid())
    ))
  );
