-- ════════════════════════════════════════════════════════════════════
--  BESTIES MATCH CLUB ♡  ·  schema, segurança (RLS) e regras de negócio
-- ════════════════════════════════════════════════════════════════════
--  Princípios:
--  • Nada é acessível a quem não está vinculada a uma integrante ativa.
--  • Gabaritos (answer_keys) só são lidos pela dona do quiz.
--  • A correção acontece no banco (trigger security definer) e as notas
--    (answer_grades) só chegam às jogadoras depois da liberação da rodada.
--  • Escritas sensíveis passam por funções RPC que validam tudo.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ─────────────────────────── TABELAS ───────────────────────────

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Besties Match Club',
  slogan text not null default 'How well do we really know each other?',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  slug text not null,
  user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null,
  nickname text,
  bio text,
  emoji text not null default '♡',
  color text not null default '#EB76AD',
  avatar_path text,
  role text not null default 'member' check (role in ('admin','member')),
  is_active boolean not null default true,
  position int not null default 0,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, slug),
  constraint members_color_hex check (color ~* '^#[0-9a-f]{6}$'),
  constraint members_text_len check (
    char_length(display_name) between 1 and 40
    and coalesce(char_length(nickname),0) <= 40
    and coalesce(char_length(bio),0) <= 280
    and char_length(emoji) <= 16)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references public.members(id) on delete set null,
  expires_at timestamptz not null default now() + interval '14 days',
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Banco de perguntas padrão (kind = default) e de sugestões (kind = suggestion)
create table public.question_templates (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  kind text not null default 'default' check (kind in ('default','suggestion')),
  category text not null,
  type text not null default 'single'
    check (type in ('single','true_false','image_choice','open','scale','multi')),
  prompt text not null,
  options text[] not null default '{}',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.compat_versions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  version_number int not null,
  status text not null default 'draft' check (status in ('draft','published','superseded')),
  dirty boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, version_number)
);
create unique index compat_one_draft on public.compat_versions(group_id) where status = 'draft';
create unique index compat_one_published on public.compat_versions(group_id) where status = 'published';

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references public.members(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.quiz_versions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  version_number int not null,
  status text not null default 'draft' check (status in ('draft','published','superseded')),
  dirty boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (quiz_id, version_number)
);
create unique index quiz_one_draft on public.quiz_versions(quiz_id) where status = 'draft';
create unique index quiz_one_published on public.quiz_versions(quiz_id) where status = 'published';

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_version_id uuid references public.quiz_versions(id) on delete cascade,
  compat_version_id uuid references public.compat_versions(id) on delete cascade,
  position int not null default 0,
  category text not null default 'Geral',
  type text not null default 'single'
    check (type in ('single','true_false','image_choice','open','scale','multi')),
  prompt text not null default '',
  image_path text,
  scale_min int not null default 1,
  scale_max int not null default 5,
  scale_min_label text,
  scale_max_label text,
  manual_review boolean not null default false,
  is_active boolean not null default true,
  origin_id uuid,
  created_at timestamptz not null default now(),
  constraint questions_one_parent check (num_nonnulls(quiz_version_id, compat_version_id) = 1),
  constraint questions_scale check (scale_min < scale_max and scale_min >= 0 and scale_max <= 10),
  constraint questions_prompt_len check (char_length(prompt) <= 240)
);
create index questions_quiz_version on public.questions(quiz_version_id);
create index questions_compat_version on public.questions(compat_version_id);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  position int not null default 0,
  label text not null default '',
  image_path text,
  constraint options_label_len check (char_length(label) <= 120)
);
create index options_question on public.question_options(question_id);

-- GABARITO PRIVADO: só a dona do quiz enxerga.
create table public.answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  option_ids uuid[] not null default '{}',
  scale_value int,
  accepted_texts text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  number int not null,
  title text not null,
  status text not null default 'open' check (status in ('open','revealed','closed')),
  archived boolean not null default false,
  compat_version_id uuid not null references public.compat_versions(id),
  weights jsonb not null,
  release_at timestamptz,
  revealed_at timestamptz,
  closed_at timestamptz,
  frozen_raw jsonb,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (group_id, number)
);
create unique index rounds_one_active on public.rounds(group_id) where status <> 'closed';

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  quiz_version_id uuid not null references public.quiz_versions(id) on delete cascade,
  guesser_id uuid not null references public.members(id) on delete cascade,
  target_id uuid not null references public.members(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint attempts_not_self check (guesser_id <> target_id)
);
create index attempts_round on public.quiz_attempts(round_id, guesser_id, target_id);

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  option_ids uuid[] not null default '{}',
  scale_value int,
  text_value text,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id),
  constraint answers_text_len check (coalesce(char_length(text_value),0) <= 200)
);

-- Notas calculadas no backend. score ∈ [0,1]; null = aguardando correção manual.
create table public.answer_grades (
  answer_id uuid primary key references public.quiz_answers(id) on delete cascade,
  score numeric(5,4),
  status text not null check (status in ('auto','pending','manual')),
  graded_at timestamptz not null default now()
);

create table public.compat_responses (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  option_ids uuid[] not null default '{}',
  scale_value int,
  updated_at timestamptz not null default now(),
  unique (round_id, member_id, question_id)
);

create table public.compat_submissions (
  round_id uuid not null references public.rounds(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (round_id, member_id)
);

create table public.predictions (
  round_id uuid not null references public.rounds(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  predicted_member_id uuid not null references public.members(id) on delete cascade,
  estimates jsonb not null default '{}'::jsonb,
  note text,
  updated_at timestamptz not null default now(),
  primary key (round_id, member_id),
  constraint predictions_not_self check (member_id <> predicted_member_id),
  constraint predictions_note_len check (coalesce(char_length(note),0) <= 140)
);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  code text not null,
  round_id uuid references public.rounds(id) on delete set null,
  unlocked_at timestamptz not null default now(),
  unique (member_id, code)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.members(id) on delete cascade,
  actor_id uuid references public.members(id) on delete set null,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_recipient on public.notifications(recipient_id, created_at desc);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  author_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('photo','note')),
  body text,
  image_path text,
  color text not null default '#F9D4E5',
  tilt numeric not null default 0,
  created_at timestamptz not null default now(),
  constraint memories_body_len check (coalesce(char_length(body),0) <= 500),
  constraint memories_has_content check (body is not null or image_path is not null)
);

create table public.memory_hearts (
  memory_id uuid not null references public.memories(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (memory_id, member_id)
);

create table public.question_suggestions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  author_id uuid not null references public.members(id) on delete cascade,
  prompt text not null,
  type text not null default 'single' check (type in ('single','multi','scale','true_false')),
  category text not null default 'Geral',
  options text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint suggestions_prompt_len check (char_length(prompt) between 3 and 240)
);

-- ─────────────────────────── HELPERS ───────────────────────────

create or replace function public.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid() and is_active limit 1
$$;

create or replace function public.current_group_id() returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from public.members where user_id = auth.uid() and is_active limit 1
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.members where user_id = auth.uid() and is_active and role = 'admin')
$$;

create or replace function public.require_member() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.current_member_id();
begin
  if me is null then raise exception 'Acesso restrito às integrantes do clube.' using errcode = '42501'; end if;
  return me;
end $$;

create or replace function public.require_admin() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.require_member();
begin
  if not public.is_admin() then raise exception 'Apenas a administradora pode fazer isso.' using errcode = '42501'; end if;
  return me;
end $$;

create or replace function public.round_is_released(r public.rounds) returns boolean
language sql stable as $$
  select r.status in ('revealed','closed') or (r.release_at is not null and r.release_at <= now())
$$;

create or replace function public.round_released(p_round uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.round_is_released(r) from public.rounds r where r.id = p_round), false)
$$;

create or replace function public.active_round_id(p_group uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.rounds where group_id = p_group and status <> 'closed' order by number desc limit 1
$$;

create or replace function public.normalize_text(t text) returns text
language sql immutable as $$
  select regexp_replace(lower(extensions.unaccent(coalesce(trim(t),''))), '[^a-z0-9]+', ' ', 'g')
$$;

-- Notifica as integrantes (todas ou uma) sobre ações reais.
create or replace function public.notify(p_group uuid, p_actor uuid, p_type text, p_payload jsonb default '{}'::jsonb, p_only uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications(recipient_id, actor_id, type, payload)
  select m.id, p_actor, p_type, coalesce(p_payload, '{}'::jsonb)
  from public.members m
  where m.group_id = p_group and m.is_active and m.user_id is not null
    and (p_only is null or m.id = p_only)
    and (p_actor is null or m.id <> p_actor or p_only is not null);
end $$;

create or replace function public.unlock_achievement(p_member uuid, p_code text, p_round uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare inserted int;
begin
  insert into public.achievements(member_id, code, round_id) values (p_member, p_code, p_round)
  on conflict (member_id, code) do nothing;
  get diagnostics inserted = row_count;
  if inserted > 0 then
    perform public.notify((select group_id from public.members where id = p_member), p_member, 'achievement', jsonb_build_object('code', p_code));
    -- a própria dona também recebe
    perform public.notify((select group_id from public.members where id = p_member), p_member, 'achievement_self', jsonb_build_object('code', p_code), p_member);
  end if;
end $$;

-- ─────────────────── GUARDS (proteção de colunas) ───────────────────

-- SECURITY INVOKER de propósito: current_user = 'authenticated' só em updates diretos do app
create or replace function public.members_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    if new.user_id is distinct from old.user_id or new.slug <> old.slug or new.group_id <> old.group_id
       or new.role <> old.role or new.is_active <> old.is_active or new.position <> old.position
       or new.joined_at is distinct from old.joined_at then
      raise exception 'Esse campo só pode ser alterado pela administração.' using errcode = '42501';
    end if;
    if new.avatar_path is not null and new.avatar_path is distinct from old.avatar_path
       and split_part(new.avatar_path, '/', 1) <> old.id::text then
      raise exception 'Foto inválida.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.members_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_path is not null and old.avatar_path is null then
    perform public.unlock_achievement(new.id, 'photo_ready');
  end if;
  return null;
end $$;
create trigger members_after_update after update on public.members for each row execute function public.members_after_update();
create trigger members_guard before update on public.members for each row execute function public.members_guard();

-- Marca rascunhos como alterados (permite publicar nova versão)
create or replace function public.mark_version_dirty() returns trigger
language plpgsql security definer set search_path = public as $$
declare qid uuid; qv uuid; cv uuid;
begin
  if tg_table_name = 'questions' then
    qv := coalesce(new.quiz_version_id, old.quiz_version_id);
    cv := coalesce(new.compat_version_id, old.compat_version_id);
  else
    qid := coalesce(new.question_id, old.question_id);
    select quiz_version_id, compat_version_id into qv, cv from public.questions where id = qid;
  end if;
  if qv is not null then update public.quiz_versions set dirty = true where id = qv and status = 'draft' and not dirty; end if;
  if cv is not null then update public.compat_versions set dirty = true where id = cv and status = 'draft' and not dirty; end if;
  return null;
end $$;
create trigger questions_dirty after insert or update or delete on public.questions for each row execute function public.mark_version_dirty();
create trigger options_dirty after insert or update or delete on public.question_options for each row execute function public.mark_version_dirty();
create trigger keys_dirty after insert or update or delete on public.answer_keys for each row execute function public.mark_version_dirty();

-- Gabarito precisa apontar só para alternativas da própria pergunta
create or replace function public.answer_keys_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from unnest(new.option_ids) oid
             where not exists (select 1 from public.question_options o where o.id = oid and o.question_id = new.question_id)) then
    raise exception 'Gabarito aponta para alternativa inexistente.';
  end if;
  new.accepted_texts := coalesce((select array_agg(distinct trim(t)) from unnest(new.accepted_texts) t where trim(t) <> ''), '{}');
  new.updated_at := now();
  return new;
end $$;
create trigger answer_keys_guard before insert or update on public.answer_keys for each row execute function public.answer_keys_guard();

-- ─────────────────── CORREÇÃO AUTOMÁTICA (backend) ───────────────────

create or replace function public.grade_answer(p_answer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  a public.quiz_answers; q public.questions; k public.answer_keys;
  s numeric; st text := 'auto'; inter int; uni int;
begin
  select * into a from public.quiz_answers where id = p_answer;
  select * into q from public.questions where id = a.question_id;
  select * into k from public.answer_keys where question_id = q.id;
  if k.question_id is null then
    s := null; st := 'pending';
  elsif q.type in ('single','true_false','image_choice') then
    s := case when cardinality(a.option_ids) = 1 and a.option_ids[1] = any(k.option_ids) then 1 else 0 end;
  elsif q.type = 'multi' then
    select count(*) into inter from (select unnest(a.option_ids) intersect select unnest(k.option_ids)) x;
    select count(*) into uni from (select unnest(a.option_ids) union select unnest(k.option_ids)) x;
    s := case when uni = 0 then 0 else inter::numeric / uni end;
  elsif q.type = 'scale' then
    s := case when a.scale_value is null or k.scale_value is null then 0
         else greatest(0, 1 - abs(a.scale_value - k.scale_value)::numeric / (q.scale_max - q.scale_min)) end;
  elsif q.type = 'open' then
    if exists (select 1 from unnest(k.accepted_texts) t where public.normalize_text(t) = public.normalize_text(a.text_value)
               and public.normalize_text(t) <> '') then
      s := 1;
    elsif q.manual_review then
      s := null; st := 'pending';
    else
      s := 0;
    end if;
  end if;
  insert into public.answer_grades(answer_id, score, status, graded_at) values (p_answer, round(s, 4), st, now())
  on conflict (answer_id) do update set score = excluded.score, status = excluded.status, graded_at = now();
end $$;

-- ───────────────────────── VERSIONAMENTO ─────────────────────────

create or replace function public._clone_questions(p_from_quiz uuid, p_to_quiz uuid, p_from_compat uuid, p_to_compat uuid)
returns void language plpgsql security definer set search_path = public as $$
declare q record; o record; new_q uuid; new_o uuid; map jsonb;
begin
  for q in select * from public.questions
           where (p_from_quiz is not null and quiz_version_id = p_from_quiz)
              or (p_from_compat is not null and compat_version_id = p_from_compat)
           order by position, created_at loop
    insert into public.questions(quiz_version_id, compat_version_id, position, category, type, prompt, image_path,
      scale_min, scale_max, scale_min_label, scale_max_label, manual_review, is_active, origin_id)
    values (p_to_quiz, p_to_compat, q.position, q.category, q.type, q.prompt, q.image_path,
      q.scale_min, q.scale_max, q.scale_min_label, q.scale_max_label, q.manual_review, q.is_active, coalesce(q.origin_id, q.id))
    returning id into new_q;
    map := '{}'::jsonb;
    for o in select * from public.question_options where question_id = q.id order by position loop
      insert into public.question_options(question_id, position, label, image_path) values (new_q, o.position, o.label, o.image_path)
      returning id into new_o;
      map := map || jsonb_build_object(o.id::text, new_o::text);
    end loop;
    insert into public.answer_keys(question_id, option_ids, scale_value, accepted_texts)
    select new_q,
           coalesce((select array_agg((map->>x::text)::uuid) from unnest(k.option_ids) x where map ? x::text), '{}'),
           k.scale_value, k.accepted_texts
    from public.answer_keys k where k.question_id = q.id;
  end loop;
end $$;

create or replace function public._seed_question(p_quiz_version uuid, p_compat_version uuid, p_pos int, p_category text, p_type text, p_prompt text, p_options text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare new_q uuid; i int := 0; lbl text; opts text[] := p_options;
begin
  insert into public.questions(quiz_version_id, compat_version_id, position, category, type, prompt, manual_review)
  values (p_quiz_version, p_compat_version, p_pos, p_category, p_type, p_prompt, p_type = 'open') returning id into new_q;
  if p_type = 'true_false' and coalesce(cardinality(opts),0) = 0 then opts := array['Verdadeiro','Falso']; end if;
  if p_type in ('single','multi','image_choice') and coalesce(cardinality(opts),0) = 0 and p_quiz_version is not null then
    opts := array['','','',''];  -- alternativas em branco para a dona preencher
  end if;
  foreach lbl in array coalesce(opts, '{}') loop
    insert into public.question_options(question_id, position, label) values (new_q, i, lbl);
    i := i + 1;
  end loop;
  return new_q;
end $$;

create or replace function public.ensure_quiz_draft() returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id();
  qz uuid; v uuid; pub uuid; next_num int; t record;
begin
  insert into public.quizzes(member_id) values (me) on conflict (member_id) do nothing;
  select id into qz from public.quizzes where member_id = me;
  select id into v from public.quiz_versions where quiz_id = qz and status = 'draft';
  if v is not null then return v; end if;
  select id into pub from public.quiz_versions where quiz_id = qz and status = 'published';
  select coalesce(max(version_number),0) + 1 into next_num from public.quiz_versions where quiz_id = qz;
  insert into public.quiz_versions(quiz_id, version_number, status) values (qz, next_num, 'draft') returning id into v;
  if pub is not null then
    perform public._clone_questions(pub, v, null, null);
  else
    for t in select * from public.question_templates where group_id = g and kind = 'default' order by position loop
      perform public._seed_question(v, null, t.position, t.category, t.type, t.prompt, t.options);
    end loop;
  end if;
  update public.quiz_versions set dirty = false where id = v;
  return v;
end $$;

-- Lista os problemas que impedem a publicação (vazio = ok)
create or replace function public.version_issues(p_quiz_version uuid, p_compat_version uuid)
returns table(question_id uuid, issue text)
language sql stable security definer set search_path = public as $$
  with qs as (
    select q.* from public.questions q
    where q.is_active and ((p_quiz_version is not null and q.quiz_version_id = p_quiz_version)
                        or (p_compat_version is not null and q.compat_version_id = p_compat_version))
  ), opt as (
    select q.id, count(o.id) filter (where trim(o.label) <> '' or o.image_path is not null) as filled,
           count(o.id) as total
    from qs q left join public.question_options o on o.question_id = q.id group by q.id
  )
  select q.id, 'Escreva o enunciado da pergunta.' from qs q where trim(q.prompt) = ''
  union all
  select q.id, 'Preencha pelo menos duas alternativas (e apague as vazias).' from qs q join opt on opt.id = q.id
    where q.type in ('single','multi','image_choice','true_false') and (opt.filled < 2 or opt.filled <> opt.total)
  union all
  select q.id, 'Defina a resposta correta.' from qs q left join public.answer_keys k on k.question_id = q.id
    where p_quiz_version is not null and (
      (k.question_id is null and not (q.type = 'open' and q.manual_review))
      or (q.type in ('single','true_false','image_choice') and cardinality(k.option_ids) <> 1)
      or (q.type = 'multi' and cardinality(k.option_ids) < 1)
      or (q.type = 'scale' and (k.scale_value is null or k.scale_value not between q.scale_min and q.scale_max))
      or (q.type = 'open' and cardinality(k.accepted_texts) = 0 and not q.manual_review))
  union all
  select q.id, 'Respostas abertas não entram no teste de compatibilidade.' from qs q
    where p_compat_version is not null and q.type = 'open'
$$;

create or replace function public.publish_quiz() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); qz uuid; d public.quiz_versions; has_pub boolean; n_issues int; n_active int;
begin
  select id into qz from public.quizzes where member_id = me;
  select * into d from public.quiz_versions where quiz_id = qz and status = 'draft';
  if d.id is null then raise exception 'Não há rascunho para publicar.'; end if;
  select exists(select 1 from public.quiz_versions where quiz_id = qz and status = 'published') into has_pub;
  if has_pub and not d.dirty then raise exception 'Nada mudou desde a última versão publicada.'; end if;
  select count(*) into n_active from public.questions where quiz_version_id = d.id and is_active;
  if n_active < 3 then raise exception 'Seu quiz precisa de pelo menos 3 perguntas ativas.'; end if;
  select count(distinct question_id) into n_issues from public.version_issues(d.id, null);
  if n_issues > 0 then raise exception '% pergunta(s) ainda precisam ser completadas ou desativadas.', n_issues; end if;
  update public.quiz_versions set status = 'superseded' where quiz_id = qz and status = 'published';
  update public.quiz_versions set status = 'published', published_at = now(), dirty = false where id = d.id;
  perform public.notify(public.current_group_id(), me, case when has_pub then 'quiz_updated' else 'quiz_published' end,
    jsonb_build_object('version', d.version_number, 'questions', n_active));
  perform public.unlock_achievement(me, 'quiz_author');
  if has_pub then perform public.unlock_achievement(me, 'quiz_remix'); end if;
  return d.version_number;
end $$;

create or replace function public.discard_quiz_draft() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); qz uuid;
begin
  select id into qz from public.quizzes where member_id = me;
  if not exists (select 1 from public.quiz_versions where quiz_id = qz and status = 'published') then
    raise exception 'Você ainda não tem uma versão publicada para restaurar.';
  end if;
  delete from public.quiz_versions where quiz_id = qz and status = 'draft';
end $$;

create or replace function public.ensure_compat_draft() returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); g uuid := public.current_group_id(); v uuid; pub uuid; next_num int;
begin
  select id into v from public.compat_versions where group_id = g and status = 'draft';
  if v is not null then return v; end if;
  select id into pub from public.compat_versions where group_id = g and status = 'published';
  select coalesce(max(version_number),0) + 1 into next_num from public.compat_versions where group_id = g;
  insert into public.compat_versions(group_id, version_number, status) values (g, next_num, 'draft') returning id into v;
  if pub is not null then perform public._clone_questions(null, null, pub, v); end if;
  update public.compat_versions set dirty = false where id = v;
  return v;
end $$;

create or replace function public.publish_compat() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); g uuid := public.current_group_id(); d public.compat_versions; n int; n_issues int;
begin
  select * into d from public.compat_versions where group_id = g and status = 'draft';
  if d.id is null then raise exception 'Não há rascunho para publicar.'; end if;
  if not d.dirty then raise exception 'Nada mudou desde a última versão publicada.'; end if;
  select count(*) into n from public.questions where compat_version_id = d.id and is_active;
  if n < 5 then raise exception 'O questionário precisa de pelo menos 5 perguntas ativas.'; end if;
  select count(distinct question_id) into n_issues from public.version_issues(null, d.id);
  if n_issues > 0 then raise exception '% pergunta(s) ainda precisam ser completadas ou desativadas.', n_issues; end if;
  update public.compat_versions set status = 'superseded' where group_id = g and status = 'published';
  update public.compat_versions set status = 'published', published_at = now(), dirty = false where id = d.id;
  return d.version_number;
end $$;

-- ───────────────────────── QUIZ DAS MENINAS ─────────────────────────

create or replace function public.start_quiz_attempt(p_target uuid, p_restart boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r uuid; pub uuid; existing public.quiz_attempts; new_id uuid;
begin
  r := public.active_round_id(g);
  if r is null then raise exception 'Nenhuma rodada aberta no momento.'; end if;
  if p_target = me then raise exception 'Seu próprio quiz você edita em Meu quiz ♡'; end if;
  if not exists (select 1 from public.members where id = p_target and group_id = g and is_active) then
    raise exception 'Integrante não encontrada.';
  end if;
  select v.id into pub from public.quiz_versions v join public.quizzes z on z.id = v.quiz_id
  where z.member_id = p_target and v.status = 'published';
  if pub is null then raise exception 'Ela ainda não publicou o quiz.'; end if;
  select * into existing from public.quiz_attempts
  where round_id = r and guesser_id = me and target_id = p_target order by started_at desc limit 1;
  if existing.id is not null and not p_restart then return existing.id; end if;
  insert into public.quiz_attempts(round_id, quiz_version_id, guesser_id, target_id) values (r, pub, me, p_target)
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.save_quiz_answer(p_attempt uuid, p_question uuid, p_option_ids uuid[] default '{}', p_scale int default null, p_text text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); att public.quiz_attempts; q public.questions; rs text; ans uuid; n_opts int;
begin
  select * into att from public.quiz_attempts where id = p_attempt;
  if att.id is null or att.guesser_id <> me then raise exception 'Tentativa não encontrada.' using errcode = '42501'; end if;
  if att.status = 'completed' then raise exception 'Esse quiz já foi concluído. Use "refazer" para jogar de novo.'; end if;
  select status into rs from public.rounds where id = att.round_id;
  if rs = 'closed' then raise exception 'Essa rodada já foi encerrada.'; end if;
  select * into q from public.questions where id = p_question;
  if q.id is null or q.quiz_version_id <> att.quiz_version_id or not q.is_active then raise exception 'Pergunta inválida.'; end if;
  p_option_ids := coalesce(p_option_ids, '{}');
  select count(*) into n_opts from unnest(p_option_ids) x
    where exists (select 1 from public.question_options o where o.id = x and o.question_id = q.id);
  if n_opts <> cardinality(p_option_ids) then raise exception 'Alternativa inválida.'; end if;
  if q.type in ('single','true_false','image_choice') and cardinality(p_option_ids) <> 1 then raise exception 'Escolha uma alternativa.'; end if;
  if q.type = 'multi' and cardinality(p_option_ids) < 1 then raise exception 'Escolha pelo menos uma alternativa.'; end if;
  if q.type = 'scale' and (p_scale is null or p_scale not between q.scale_min and q.scale_max) then raise exception 'Valor fora da escala.'; end if;
  if q.type = 'open' and coalesce(trim(p_text),'') = '' then raise exception 'Escreva sua resposta.'; end if;

  insert into public.quiz_answers(attempt_id, question_id, option_ids, scale_value, text_value, answered_at)
  values (p_attempt, p_question,
          case when q.type in ('scale','open') then '{}' else (select array_agg(distinct x) from unnest(p_option_ids) x) end,
          case when q.type = 'scale' then p_scale end,
          case when q.type = 'open' then left(trim(p_text), 200) end, now())
  on conflict (attempt_id, question_id) do update
    set option_ids = excluded.option_ids, scale_value = excluded.scale_value, text_value = excluded.text_value, answered_at = now()
  returning id into ans;
  update public.quiz_attempts set last_activity_at = now() where id = p_attempt;
  perform public.grade_answer(ans);
end $$;

create or replace function public.complete_quiz_attempt(p_attempt uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); att public.quiz_attempts; missing int; done_targets int; total_targets int;
begin
  select * into att from public.quiz_attempts where id = p_attempt;
  if att.id is null or att.guesser_id <> me then raise exception 'Tentativa não encontrada.' using errcode = '42501'; end if;
  if att.status = 'completed' then return; end if;
  select count(*) into missing from public.questions q
  where q.quiz_version_id = att.quiz_version_id and q.is_active
    and not exists (select 1 from public.quiz_answers a where a.attempt_id = att.id and a.question_id = q.id);
  if missing > 0 then raise exception 'Ainda faltam % pergunta(s).', missing; end if;
  update public.quiz_attempts set status = 'completed', completed_at = now(), last_activity_at = now() where id = att.id;
  perform public.notify(public.current_group_id(), me, 'answered_your_quiz', jsonb_build_object('round_id', att.round_id), att.target_id);
  perform public.unlock_achievement(me, 'first_guess', att.round_id);

  select count(distinct a.target_id) into done_targets from public.quiz_attempts a
  where a.round_id = att.round_id and a.guesser_id = me and a.status = 'completed';
  select count(*) into total_targets from public.members m
  where m.group_id = public.current_group_id() and m.is_active and m.id <> me;
  if done_targets >= total_targets and total_targets > 0 then
    perform public.unlock_achievement(me, 'all_four', att.round_id);
    perform public._maybe_ready(me, att.round_id);
  end if;
end $$;

-- Correção manual das respostas abertas (somente a dona do quiz)
create or replace function public.grade_open_answer(p_answer uuid, p_correct boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); tgt uuid; qt text; rs text;
begin
  select att.target_id, q.type, r.status into tgt, qt, rs
  from public.quiz_answers a join public.quiz_attempts att on att.id = a.attempt_id
  join public.questions q on q.id = a.question_id join public.rounds r on r.id = att.round_id
  where a.id = p_answer;
  if tgt is null or tgt <> me then raise exception 'Você só corrige respostas do seu próprio quiz.' using errcode = '42501'; end if;
  if qt <> 'open' then raise exception 'Só respostas abertas têm correção manual.'; end if;
  if rs = 'closed' then raise exception 'Essa rodada já foi encerrada.'; end if;
  insert into public.answer_grades(answer_id, score, status) values (p_answer, case when p_correct then 1 else 0 end, 'manual')
  on conflict (answer_id) do update set score = excluded.score, status = 'manual', graded_at = now();
end $$;

-- ───────────────────────── COMPATIBILIDADE ─────────────────────────

create or replace function public.save_compat_response(p_question uuid, p_option_ids uuid[] default '{}', p_scale int default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds; q public.questions; n_opts int; submitted boolean; last_n timestamptz;
begin
  select * into r from public.rounds where id = public.active_round_id(g);
  if r.id is null then raise exception 'Nenhuma rodada aberta no momento.'; end if;
  select * into q from public.questions where id = p_question;
  if q.id is null or q.compat_version_id <> r.compat_version_id or not q.is_active then raise exception 'Pergunta inválida.'; end if;
  p_option_ids := coalesce(p_option_ids, '{}');
  select count(*) into n_opts from unnest(p_option_ids) x
    where exists (select 1 from public.question_options o where o.id = x and o.question_id = q.id);
  if n_opts <> cardinality(p_option_ids) then raise exception 'Alternativa inválida.'; end if;
  if q.type in ('single','true_false','image_choice') and cardinality(p_option_ids) <> 1 then raise exception 'Escolha uma alternativa.'; end if;
  if q.type = 'multi' and cardinality(p_option_ids) < 1 then raise exception 'Escolha pelo menos uma alternativa.'; end if;
  if q.type = 'scale' and (p_scale is null or p_scale not between q.scale_min and q.scale_max) then raise exception 'Valor fora da escala.'; end if;

  insert into public.compat_responses(round_id, member_id, question_id, option_ids, scale_value, updated_at)
  values (r.id, me, q.id,
          case when q.type = 'scale' then '{}' else (select array_agg(distinct x) from unnest(p_option_ids) x) end,
          case when q.type = 'scale' then p_scale end, now())
  on conflict (round_id, member_id, question_id) do update
    set option_ids = excluded.option_ids, scale_value = excluded.scale_value, updated_at = now();

  select exists(select 1 from public.compat_submissions where round_id = r.id and member_id = me) into submitted;
  if submitted then
    select max(created_at) into last_n from public.notifications where actor_id = me and type = 'compat_updated';
    if last_n is null or last_n < now() - interval '2 hours' then
      perform public.notify(g, me, 'compat_updated', jsonb_build_object('round_id', r.id));
    end if;
  end if;
end $$;

create or replace function public.submit_compat() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds; missing int;
begin
  select * into r from public.rounds where id = public.active_round_id(g);
  if r.id is null then raise exception 'Nenhuma rodada aberta no momento.'; end if;
  select count(*) into missing from public.questions q
  where q.compat_version_id = r.compat_version_id and q.is_active
    and not exists (select 1 from public.compat_responses c where c.round_id = r.id and c.member_id = me and c.question_id = q.id);
  if missing > 0 then raise exception 'Ainda faltam % pergunta(s).', missing; end if;
  insert into public.compat_submissions(round_id, member_id) values (r.id, me) on conflict do nothing;
  if found then
    perform public.notify(g, me, 'compat_completed', jsonb_build_object('round_id', r.id));
    perform public.unlock_achievement(me, 'soul_search', r.id);
    perform public._maybe_ready(me, r.id);
  end if;
end $$;

-- Reaproveita respostas da rodada anterior (perguntas equivalentes por linhagem)
create or replace function public.copy_previous_compat() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds; prev uuid; n int;
begin
  select * into r from public.rounds where id = public.active_round_id(g);
  if r.id is null then raise exception 'Nenhuma rodada aberta no momento.'; end if;
  select pr.id into prev from public.rounds pr
  where pr.group_id = g and pr.number < r.number
    and exists (select 1 from public.compat_responses c where c.round_id = pr.id and c.member_id = me)
  order by pr.number desc limit 1;
  if prev is null then raise exception 'Não encontrei respostas suas em rodadas anteriores.'; end if;
  insert into public.compat_responses(round_id, member_id, question_id, option_ids, scale_value)
  select r.id, me, nq.id,
         coalesce((select array_agg(no.id) from public.question_options oo
                   join public.question_options no on no.question_id = nq.id and no.position = oo.position and no.label = oo.label
                   where oo.id = any(c.option_ids)), '{}'),
         c.scale_value
  from public.compat_responses c
  join public.questions oq on oq.id = c.question_id
  join public.questions nq on nq.compat_version_id = r.compat_version_id and nq.is_active
       and coalesce(nq.origin_id, nq.id) = coalesce(oq.origin_id, oq.id) and nq.type = oq.type
  where c.round_id = prev and c.member_id = me
  on conflict (round_id, member_id, question_id) do nothing;
  get diagnostics n = row_count;
  delete from public.compat_responses where round_id = r.id and member_id = me
    and cardinality(option_ids) = 0 and scale_value is null;
  return n;
end $$;

create or replace function public._maybe_ready(p_member uuid, p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid; others int; done int;
begin
  select group_id into g from public.members where id = p_member;
  if not exists (select 1 from public.compat_submissions where round_id = p_round and member_id = p_member) then return; end if;
  select count(*) into others from public.members where group_id = g and is_active and id <> p_member;
  select count(distinct target_id) into done from public.quiz_attempts
    where round_id = p_round and guesser_id = p_member and status = 'completed';
  if done >= others then
    if not exists (select 1 from public.notifications where actor_id = p_member and type = 'ready_for_match' and payload->>'round_id' = p_round::text) then
      perform public.notify(g, p_member, 'ready_for_match', jsonb_build_object('round_id', p_round));
    end if;
  end if;
end $$;

-- ───────────────────────── PREVISÕES ─────────────────────────

create or replace function public.save_prediction(p_predicted uuid, p_estimates jsonb default '{}'::jsonb, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds; clean jsonb := '{}'::jsonb; k text; v numeric;
begin
  select * into r from public.rounds where id = public.active_round_id(g);
  if r.id is null then raise exception 'Nenhuma rodada aberta no momento.'; end if;
  if public.round_is_released(r) then raise exception 'Os resultados já saíram, as apostas estão fechadas!'; end if;
  if p_predicted = me or not exists (select 1 from public.members where id = p_predicted and group_id = g and is_active) then
    raise exception 'Escolha uma das suas amigas.';
  end if;
  for k, v in select key, (value #>> '{}')::numeric from jsonb_each(coalesce(p_estimates,'{}'::jsonb)) loop
    if exists (select 1 from public.members where id::text = k and group_id = g and id <> me) and v between 0 and 100 then
      clean := clean || jsonb_build_object(k, round(v));
    end if;
  end loop;
  insert into public.predictions(round_id, member_id, predicted_member_id, estimates, note, updated_at)
  values (r.id, me, p_predicted, clean, nullif(left(trim(coalesce(p_note,'')),140),''), now())
  on conflict (round_id, member_id) do update set predicted_member_id = excluded.predicted_member_id,
    estimates = excluded.estimates, note = excluded.note, updated_at = now();
end $$;

-- ───────────────────────── PROGRESSO E RESULTADOS ─────────────────────────

-- Progresso da rodada sem revelar nenhuma resposta
create or replace function public.get_round_progress(p_round uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds; res jsonb;
begin
  select * into r from public.rounds where id = coalesce(p_round, public.active_round_id(g)) and group_id = g;
  if r.id is null then return null; end if;
  select jsonb_build_object(
    'round_id', r.id,
    'compat_total', (select count(*) from public.questions where compat_version_id = r.compat_version_id and is_active),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
        'member_id', m.id,
        'compat_answered', (select count(*) from public.compat_responses c join public.questions q on q.id = c.question_id and q.is_active
                            where c.round_id = r.id and c.member_id = m.id),
        'compat_submitted', exists(select 1 from public.compat_submissions s where s.round_id = r.id and s.member_id = m.id),
        'predicted', exists(select 1 from public.predictions p where p.round_id = r.id and p.member_id = m.id),
        'quiz_version', (select v.version_number from public.quiz_versions v join public.quizzes z on z.id = v.quiz_id
                         where z.member_id = m.id and v.status = 'published'),
        'quiz_questions', (select count(*) from public.questions q join public.quiz_versions v on v.id = q.quiz_version_id
                           join public.quizzes z on z.id = v.quiz_id where z.member_id = m.id and v.status = 'published' and q.is_active)
      ) order by m.position), '[]'::jsonb) from public.members m where m.group_id = g and m.is_active),
    'pairs', (select coalesce(jsonb_agg(jsonb_build_object(
        'guesser_id', x.guesser_id, 'target_id', x.target_id, 'status', x.status,
        'answered', x.answered, 'total', x.total, 'version', x.version_number,
        'last_activity_at', x.last_activity_at, 'completed_at', x.completed_at)), '[]'::jsonb)
      from (
        select distinct on (a.guesser_id, a.target_id) a.guesser_id, a.target_id, a.status, a.last_activity_at, a.completed_at,
          v.version_number,
          (select count(*) from public.quiz_answers qa join public.questions q on q.id = qa.question_id and q.is_active where qa.attempt_id = a.id) as answered,
          (select count(*) from public.questions q where q.quiz_version_id = a.quiz_version_id and q.is_active) as total
        from public.quiz_attempts a join public.quiz_versions v on v.id = a.quiz_version_id
        where a.round_id = r.id
        order by a.guesser_id, a.target_id, a.started_at desc
      ) x)
  ) into res;
  return res;
end $$;

-- Dados brutos da rodada (somente após a liberação). Rodadas encerradas usam o retrato congelado.
create or replace function public._build_round_raw(p_round uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'round', jsonb_build_object('id', r.id, 'number', r.number, 'title', r.title, 'status', r.status,
              'weights', r.weights, 'release_at', r.release_at, 'revealed_at', r.revealed_at, 'closed_at', r.closed_at,
              'compat_version', (select version_number from public.compat_versions where id = r.compat_version_id)),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'slug', m.slug, 'display_name', m.display_name,
                 'nickname', m.nickname, 'emoji', m.emoji, 'color', m.color, 'avatar_path', m.avatar_path) order by m.position), '[]')
                from public.members m where m.group_id = r.group_id and m.is_active),
    'compat_questions', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'category', q.category, 'type', q.type,
                 'prompt', q.prompt, 'scale_min', q.scale_min, 'scale_max', q.scale_max,
                 'scale_min_label', q.scale_min_label, 'scale_max_label', q.scale_max_label,
                 'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label) order by o.position), '[]')
                             from public.question_options o where o.question_id = q.id)) order by q.position), '[]')
                from public.questions q where q.compat_version_id = r.compat_version_id and q.is_active),
    'compat_responses', (select coalesce(jsonb_agg(jsonb_build_object('member_id', c.member_id, 'question_id', c.question_id,
                 'option_ids', c.option_ids, 'scale_value', c.scale_value)), '[]')
                from public.compat_responses c where c.round_id = r.id),
    'compat_submissions', (select coalesce(jsonb_agg(jsonb_build_object('member_id', s.member_id, 'completed_at', s.completed_at)), '[]')
                from public.compat_submissions s where s.round_id = r.id),
    'quiz_attempts', (select coalesce(jsonb_agg(jsonb_build_object(
                 'attempt_id', a.id, 'guesser_id', a.guesser_id, 'target_id', a.target_id, 'status', a.status,
                 'completed_at', a.completed_at, 'version', v.version_number,
                 'total', (select count(*) from public.questions q where q.quiz_version_id = a.quiz_version_id and q.is_active),
                 'answers', (select coalesce(jsonb_agg(jsonb_build_object('question_id', q.id, 'origin_id', coalesce(q.origin_id, q.id),
                                'prompt', q.prompt, 'category', q.category, 'type', q.type,
                                'score', ag.score, 'grade_status', coalesce(ag.status, 'pending')) order by q.position), '[]')
                             from public.quiz_answers qa join public.questions q on q.id = qa.question_id and q.is_active
                             left join public.answer_grades ag on ag.answer_id = qa.id
                             where qa.attempt_id = a.id))), '[]')
                from (select distinct on (guesser_id, target_id) * from public.quiz_attempts
                      where round_id = r.id
                      order by guesser_id, target_id, (status = 'completed') desc, coalesce(completed_at, started_at) desc) a
                join public.quiz_versions v on v.id = a.quiz_version_id),
    'predictions', (select coalesce(jsonb_agg(jsonb_build_object('member_id', p.member_id, 'predicted_member_id', p.predicted_member_id,
                 'estimates', p.estimates, 'note', p.note)), '[]')
                from public.predictions p where p.round_id = r.id),
    'built_at', now()
  )
  from public.rounds r where r.id = p_round
$$;

create or replace function public.get_round_raw(p_round uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_member(); g uuid := public.current_group_id(); r public.rounds;
begin
  select * into r from public.rounds where id = p_round and group_id = g;
  if r.id is null then raise exception 'Rodada não encontrada.'; end if;
  if not public.round_is_released(r) then return null; end if;
  if r.status = 'open' then  -- liberação automática por data
    update public.rounds set status = 'revealed', revealed_at = now() where id = r.id and status = 'open';
    if found then perform public.notify(g, null, 'results_released', jsonb_build_object('round_id', r.id, 'number', r.number)); end if;
  end if;
  if r.status = 'closed' and r.frozen_raw is not null then return r.frozen_raw; end if;
  return public._build_round_raw(r.id);
end $$;

-- ───────────────────────── ADMINISTRAÇÃO ─────────────────────────

create or replace function public.admin_create_round(p_title text default null, p_release_at timestamptz default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); g uuid := public.current_group_id(); cur uuid; cv uuid; n int; w jsonb; new_id uuid;
begin
  select id into cv from public.compat_versions where group_id = g and status = 'published';
  if cv is null then raise exception 'Publique o questionário de compatibilidade antes de criar uma rodada.'; end if;
  cur := public.active_round_id(g);
  if cur is not null then perform public._close_round(cur); end if;
  select coalesce(max(number),0) + 1 into n from public.rounds where group_id = g;
  select coalesce(settings->'default_weights', '{"affinity":50,"knows_them":25,"knows_me":25}'::jsonb) into w from public.groups where id = g;
  insert into public.rounds(group_id, number, title, compat_version_id, weights, release_at, created_by)
  values (g, n, coalesce(nullif(trim(p_title),''), 'Rodada ' || n), cv, w, p_release_at, me) returning id into new_id;
  perform public.notify(g, me, 'round_new', jsonb_build_object('round_id', new_id, 'number', n));
  return new_id;
end $$;

create or replace function public.admin_update_round(p_round uuid, p_title text, p_release_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  update public.rounds set title = coalesce(nullif(trim(p_title),''), title), release_at = p_release_at
  where id = p_round and group_id = public.current_group_id() and status = 'open';
  if not found then raise exception 'Só rodadas abertas (ainda não reveladas) podem ser ajustadas.'; end if;
end $$;

create or replace function public.admin_reveal_round(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); g uuid := public.current_group_id(); n int;
begin
  update public.rounds set status = 'revealed', revealed_at = now(), release_at = coalesce(release_at, now())
  where id = p_round and group_id = g and status = 'open' returning number into n;
  if n is null then raise exception 'Essa rodada não está aberta.'; end if;
  perform public.notify(g, null, 'results_released', jsonb_build_object('round_id', p_round, 'number', n));
end $$;

create or replace function public._close_round(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rounds set frozen_raw = public._build_round_raw(p_round) where id = p_round and status <> 'closed';
  update public.rounds set status = 'closed', closed_at = now(), revealed_at = coalesce(revealed_at, now()),
         frozen_raw = jsonb_set(jsonb_set(frozen_raw, '{round,status}', '"closed"'), '{round,closed_at}', to_jsonb(now()))
  where id = p_round and status <> 'closed';
end $$;

create or replace function public.admin_close_round(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if not exists (select 1 from public.rounds where id = p_round and group_id = public.current_group_id() and status <> 'closed') then
    raise exception 'Rodada não encontrada ou já encerrada.';
  end if;
  perform public._close_round(p_round);
end $$;

create or replace function public.admin_archive_round(p_round uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  update public.rounds set archived = p_archived where id = p_round and group_id = public.current_group_id() and status = 'closed';
  if not found then raise exception 'Encerre a rodada antes de arquivar.'; end if;
end $$;

create or replace function public.admin_update_group(p_name text, p_slogan text, p_settings jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); w jsonb := p_settings->'default_weights'; total numeric;
begin
  if w is not null then
    total := coalesce((w->>'affinity')::numeric,0) + coalesce((w->>'knows_them')::numeric,0) + coalesce((w->>'knows_me')::numeric,0);
    if total <> 100 or (w->>'affinity')::numeric < 0 or (w->>'knows_them')::numeric < 0 or (w->>'knows_me')::numeric < 0 then
      raise exception 'Os pesos precisam somar 100%%.';
    end if;
  end if;
  update public.groups set name = coalesce(nullif(trim(p_name),''), name), slogan = coalesce(nullif(trim(p_slogan),''), slogan),
         settings = coalesce(p_settings, settings)
  where id = public.current_group_id();
end $$;

create or replace function public.admin_update_member(p_member uuid, p_display_name text, p_role text, p_is_active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); g uuid := public.current_group_id();
begin
  if p_role not in ('admin','member') then raise exception 'Permissão inválida.'; end if;
  update public.members set display_name = coalesce(nullif(trim(p_display_name),''), display_name), role = p_role, is_active = p_is_active
  where id = p_member and group_id = g;
  if not exists (select 1 from public.members where group_id = g and role = 'admin' and is_active and user_id is not null) then
    raise exception 'O clube precisa de pelo menos uma administradora ativa.';
  end if;
end $$;

create or replace function public._create_invite(p_member uuid, p_by uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text := encode(extensions.gen_random_bytes(24), 'hex'); g uuid;
begin
  select group_id into g from public.members where id = p_member;
  update public.invites set revoked_at = now() where member_id = p_member and used_at is null and revoked_at is null;
  insert into public.invites(group_id, member_id, token_hash, created_by)
  values (g, p_member, encode(extensions.digest(tok, 'sha256'), 'hex'), p_by);
  return tok;
end $$;

create or replace function public.create_invite(p_member uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if not exists (select 1 from public.members where id = p_member and group_id = public.current_group_id()) then
    raise exception 'Integrante não encontrada.';
  end if;
  if exists (select 1 from public.members where id = p_member and user_id is not null) then
    raise exception 'Ela já tem conta. Use "gerar link de nova senha" se ela esqueceu a senha.';
  end if;
  return public._create_invite(p_member, me);
end $$;

-- Pré-visualização pública do convite (não revela nada além do nome do perfil)
create or replace function public.invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('member_id', m.id, 'display_name', m.display_name, 'color', m.color, 'emoji', m.emoji,
                            'group_name', g.name)
  from public.invites i join public.members m on m.id = i.member_id join public.groups g on g.id = i.group_id
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and i.used_at is null and i.revoked_at is null and i.expires_at > now() and m.user_id is null
$$;

-- Usado somente pela Edge Function (service_role) ao criar a conta convidada
create or replace function public.consume_invite(p_token text, p_user uuid) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare inv public.invites;
begin
  select * into inv from public.invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and used_at is null and revoked_at is null and expires_at > now() for update;
  if inv.id is null then raise exception 'Convite inválido ou expirado.'; end if;
  if exists (select 1 from public.members where id = inv.member_id and user_id is not null) then raise exception 'Perfil já ativado.'; end if;
  update public.members set user_id = p_user, joined_at = now() where id = inv.member_id;
  update public.invites set used_at = now() where id = inv.id;
  perform public.notify(inv.group_id, inv.member_id, 'member_joined', '{}'::jsonb);
  perform public.unlock_achievement(inv.member_id, 'welcome');
  return inv.member_id;
end $$;

create or replace function public.review_suggestion(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); s public.question_suggestions; v uuid; pos int;
begin
  select * into s from public.question_suggestions where id = p_id and group_id = public.current_group_id() and status = 'pending';
  if s.id is null then raise exception 'Sugestão não encontrada.'; end if;
  if p_approve then
    v := public.ensure_compat_draft();
    select coalesce(max(position),0) + 1 into pos from public.questions where compat_version_id = v;
    perform public._seed_question(null, v, pos, s.category, s.type, s.prompt, s.options);
    perform public.unlock_achievement(s.author_id, 'idea_girl');
  end if;
  update public.question_suggestions set status = case when p_approve then 'approved' else 'rejected' end, reviewed_at = now() where id = p_id;
  perform public.notify(s.group_id, me, case when p_approve then 'suggestion_approved' else 'suggestion_rejected' end,
    jsonb_build_object('prompt', s.prompt), s.author_id);
end $$;

-- Gatilhos de atividade
create or replace function public.on_memory_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.group_id, new.author_id, 'memory_new', jsonb_build_object('kind', new.kind));
  perform public.unlock_achievement(new.author_id, 'memory_keeper');
  return new;
end $$;
create trigger memories_notify after insert on public.memories for each row execute function public.on_memory_insert();

create or replace function public.on_suggestion_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  for a in select id from public.members where group_id = new.group_id and role = 'admin' and is_active and id <> new.author_id loop
    perform public.notify(new.group_id, new.author_id, 'suggestion_new', jsonb_build_object('prompt', new.prompt), a);
  end loop;
  return new;
end $$;
create trigger suggestions_notify after insert on public.question_suggestions for each row execute function public.on_suggestion_insert();

-- Revisão de um quiz respondido (gabarito só aparece depois da liberação da rodada)
create or replace function public.get_attempt_review(p_attempt uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.require_member(); att public.quiz_attempts; r public.rounds;
begin
  select * into att from public.quiz_attempts where id = p_attempt;
  if att.id is null or (att.guesser_id <> me and att.target_id <> me) then raise exception 'Tentativa não encontrada.'; end if;
  select * into r from public.rounds where id = att.round_id;
  if not public.round_is_released(r) then return null; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'question_id', q.id, 'prompt', q.prompt, 'type', q.type, 'category', q.category, 'image_path', q.image_path,
      'scale_min', q.scale_min, 'scale_max', q.scale_max,
      'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'image_path', o.image_path) order by o.position), '[]')
                  from public.question_options o where o.question_id = q.id),
      'answer', case when a.id is null then null else jsonb_build_object('option_ids', a.option_ids, 'scale_value', a.scale_value, 'text_value', a.text_value) end,
      'key', jsonb_build_object('option_ids', k.option_ids, 'scale_value', k.scale_value, 'accepted_texts', k.accepted_texts),
      'score', g.score, 'grade_status', g.status) order by q.position), '[]')
    from public.questions q
    left join public.quiz_answers a on a.question_id = q.id and a.attempt_id = att.id
    left join public.answer_keys k on k.question_id = q.id
    left join public.answer_grades g on g.answer_id = a.id
    where q.quiz_version_id = att.quiz_version_id and q.is_active);
end $$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.question_templates enable row level security;
alter table public.compat_versions enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_versions enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.answer_keys enable row level security;
alter table public.rounds enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.answer_grades enable row level security;
alter table public.compat_responses enable row level security;
alter table public.compat_submissions enable row level security;
alter table public.predictions enable row level security;
alter table public.achievements enable row level security;
alter table public.notifications enable row level security;
alter table public.memories enable row level security;
alter table public.memory_hearts enable row level security;
alter table public.question_suggestions enable row level security;

create policy groups_select on public.groups for select to authenticated using (id = public.current_group_id());

create policy members_select on public.members for select to authenticated using (group_id = public.current_group_id());
create policy members_update_self on public.members for update to authenticated
  using (id = public.current_member_id()) with check (id = public.current_member_id());

create policy invites_admin on public.invites for select to authenticated using (public.is_admin() and group_id = public.current_group_id());

create policy templates_select on public.question_templates for select to authenticated using (group_id = public.current_group_id());
create policy templates_admin_ins on public.question_templates for insert to authenticated with check (public.is_admin() and group_id = public.current_group_id());
create policy templates_admin_upd on public.question_templates for update to authenticated using (public.is_admin() and group_id = public.current_group_id()) with check (group_id = public.current_group_id());
create policy templates_admin_del on public.question_templates for delete to authenticated using (public.is_admin() and group_id = public.current_group_id());

create policy compat_versions_select on public.compat_versions for select to authenticated
  using (group_id = public.current_group_id() and (status <> 'draft' or public.is_admin()));

create policy quizzes_select on public.quizzes for select to authenticated
  using (exists (select 1 from public.members m where m.id = member_id and m.group_id = public.current_group_id()));

create policy quiz_versions_select on public.quiz_versions for select to authenticated
  using (exists (select 1 from public.quizzes z join public.members m on m.id = z.member_id
                 where z.id = quiz_id and m.group_id = public.current_group_id()
                   and (quiz_versions.status <> 'draft' or m.id = public.current_member_id())));

-- Pode ler a pergunta? (versão publicada do grupo, ou rascunho próprio / rascunho compat para admin)
create or replace function public.can_read_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.questions q
    left join public.quiz_versions v on v.id = q.quiz_version_id
    left join public.quizzes z on z.id = v.quiz_id
    left join public.members m on m.id = z.member_id
    left join public.compat_versions cv on cv.id = q.compat_version_id
    where q.id = p_question and (
      (v.id is not null and m.group_id = public.current_group_id() and (v.status <> 'draft' or m.id = public.current_member_id()))
      or (cv.id is not null and cv.group_id = public.current_group_id() and (cv.status <> 'draft' or public.is_admin()))))
$$;

-- Pode editar? (somente rascunhos: o próprio quiz, ou o compat se admin)
create or replace function public.can_edit_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.questions q
    left join public.quiz_versions v on v.id = q.quiz_version_id
    left join public.quizzes z on z.id = v.quiz_id
    left join public.compat_versions cv on cv.id = q.compat_version_id
    where q.id = p_question and (
      (v.status = 'draft' and z.member_id = public.current_member_id())
      or (cv.status = 'draft' and cv.group_id = public.current_group_id() and public.is_admin())))
$$;

create or replace function public.can_edit_version(p_quiz_version uuid, p_compat_version uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_quiz_version is not null then exists (select 1 from public.quiz_versions v join public.quizzes z on z.id = v.quiz_id
           where v.id = p_quiz_version and v.status = 'draft' and z.member_id = public.current_member_id())
    else exists (select 1 from public.compat_versions cv where cv.id = p_compat_version and cv.status = 'draft'
           and cv.group_id = public.current_group_id() and public.is_admin()) end
$$;

create policy questions_select on public.questions for select to authenticated using (public.can_read_question(id));
create policy questions_insert on public.questions for insert to authenticated with check (public.can_edit_version(quiz_version_id, compat_version_id));
create policy questions_update on public.questions for update to authenticated
  using (public.can_edit_question(id)) with check (public.can_edit_version(quiz_version_id, compat_version_id));
create policy questions_delete on public.questions for delete to authenticated using (public.can_edit_question(id));

create policy options_select on public.question_options for select to authenticated using (public.can_read_question(question_id));
create policy options_insert on public.question_options for insert to authenticated with check (public.can_edit_question(question_id));
create policy options_update on public.question_options for update to authenticated using (public.can_edit_question(question_id)) with check (public.can_edit_question(question_id));
create policy options_delete on public.question_options for delete to authenticated using (public.can_edit_question(question_id));

-- Gabarito: leitura somente pela dona (qualquer versão própria); escrita apenas em rascunho próprio de quiz.
create or replace function public.owns_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.questions q join public.quiz_versions v on v.id = q.quiz_version_id
                 join public.quizzes z on z.id = v.quiz_id
                 where q.id = p_question and z.member_id = public.current_member_id())
$$;
create policy keys_select on public.answer_keys for select to authenticated using (public.owns_question(question_id));
create policy keys_insert on public.answer_keys for insert to authenticated with check (public.owns_question(question_id) and public.can_edit_question(question_id));
create policy keys_update on public.answer_keys for update to authenticated using (public.owns_question(question_id) and public.can_edit_question(question_id)) with check (public.owns_question(question_id) and public.can_edit_question(question_id));
create policy keys_delete on public.answer_keys for delete to authenticated using (public.owns_question(question_id) and public.can_edit_question(question_id));

create policy rounds_select on public.rounds for select to authenticated using (group_id = public.current_group_id());
-- frozen_raw só sai via get_round_raw (checa liberação)
revoke select on public.rounds from authenticated, anon;
grant select (id, group_id, number, title, status, archived, compat_version_id, weights, release_at, revealed_at, closed_at, created_by, created_at)
  on public.rounds to authenticated;

create policy attempts_select on public.quiz_attempts for select to authenticated
  using (guesser_id = public.current_member_id() or target_id = public.current_member_id());

create policy answers_select on public.quiz_answers for select to authenticated
  using (exists (select 1 from public.quiz_attempts a where a.id = attempt_id
                 and (a.guesser_id = public.current_member_id() or a.target_id = public.current_member_id())));

-- Notas: só a dona do quiz (para corrigir respostas abertas). Jogadoras veem depois via get_round_raw.
create policy grades_select on public.answer_grades for select to authenticated
  using (exists (select 1 from public.quiz_answers qa join public.quiz_attempts a on a.id = qa.attempt_id
                 where qa.id = answer_id and a.target_id = public.current_member_id()));

create policy compat_responses_select on public.compat_responses for select to authenticated
  using (member_id = public.current_member_id()
         or (public.round_released(round_id) and exists (select 1 from public.rounds r where r.id = round_id and r.group_id = public.current_group_id())));

create policy compat_submissions_select on public.compat_submissions for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id and r.group_id = public.current_group_id()));

create policy predictions_select on public.predictions for select to authenticated
  using (member_id = public.current_member_id()
         or (public.round_released(round_id) and exists (select 1 from public.rounds r where r.id = round_id and r.group_id = public.current_group_id())));

create policy achievements_select on public.achievements for select to authenticated
  using (exists (select 1 from public.members m where m.id = member_id and m.group_id = public.current_group_id()));

create policy notifications_select on public.notifications for select to authenticated using (recipient_id = public.current_member_id());
create policy notifications_update on public.notifications for update to authenticated
  using (recipient_id = public.current_member_id()) with check (recipient_id = public.current_member_id());
create policy notifications_delete on public.notifications for delete to authenticated using (recipient_id = public.current_member_id());

create policy memories_select on public.memories for select to authenticated using (group_id = public.current_group_id());
create policy memories_insert on public.memories for insert to authenticated
  with check (group_id = public.current_group_id() and author_id = public.current_member_id()
              and (image_path is null or split_part(image_path, '/', 1) = public.current_member_id()::text));
create policy memories_delete on public.memories for delete to authenticated
  using (group_id = public.current_group_id() and (author_id = public.current_member_id() or public.is_admin()));

create policy hearts_select on public.memory_hearts for select to authenticated
  using (exists (select 1 from public.memories x where x.id = memory_id and x.group_id = public.current_group_id()));
create policy hearts_insert on public.memory_hearts for insert to authenticated
  with check (member_id = public.current_member_id()
              and exists (select 1 from public.memories x where x.id = memory_id and x.group_id = public.current_group_id()));
create policy hearts_delete on public.memory_hearts for delete to authenticated using (member_id = public.current_member_id());

create policy suggestions_select on public.question_suggestions for select to authenticated
  using (group_id = public.current_group_id() and (author_id = public.current_member_id() or public.is_admin()));
create policy suggestions_insert on public.question_suggestions for insert to authenticated
  with check (group_id = public.current_group_id() and author_id = public.current_member_id() and status = 'pending');

-- Somente colunas editáveis em notificações
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ───────────────────────── PERMISSÕES DE FUNÇÕES ─────────────────────────

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- internas: nunca chamadas diretamente pelo app
revoke execute on function public._clone_questions(uuid,uuid,uuid,uuid) from authenticated;
revoke execute on function public._seed_question(uuid,uuid,int,text,text,text,text[]) from authenticated;
revoke execute on function public._build_round_raw(uuid) from authenticated;
revoke execute on function public._close_round(uuid) from authenticated;
revoke execute on function public._create_invite(uuid,uuid) from authenticated;
revoke execute on function public._maybe_ready(uuid,uuid) from authenticated;
revoke execute on function public.notify(uuid,uuid,text,jsonb,uuid) from authenticated;
revoke execute on function public.unlock_achievement(uuid,text,uuid) from authenticated;
revoke execute on function public.grade_answer(uuid) from authenticated;
revoke execute on function public.consume_invite(text,uuid) from authenticated;
grant execute on function public.consume_invite(text,uuid) to service_role;
grant execute on function public.invite_info(text) to anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ───────────────────────── STORAGE ─────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 6291456, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.current_member_id() is not null);
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = public.current_member_id()::text);
create policy media_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = public.current_member_id()::text);
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = public.current_member_id()::text);

-- ───────────────────────── REALTIME ─────────────────────────

alter publication supabase_realtime add table public.notifications;
