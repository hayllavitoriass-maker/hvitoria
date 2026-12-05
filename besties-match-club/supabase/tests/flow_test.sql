-- Teste de integração do banco: simula as 5 amigas jogando uma rodada.
-- Rodar contra um banco LOCAL recém-resetado:  npm run test:db
\set ON_ERROR_STOP on
begin;

create or replace function pg_temp.act(p_slug text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select user_id from public.members where slug = p_slug), 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.expect(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond,false) then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok · %', msg;
end $$;

-- 1) contas + convites
do $$
declare m record; uid uuid; tok text;
begin
  for m in select * from public.members order by position loop
    uid := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', m.slug || '@teste.local',
            extensions.crypt('senha-teste', extensions.gen_salt('bf')), now(), now(), now());
    tok := public._create_invite(m.id, null);
    perform pg_temp.expect(public.invite_info(tok)->>'display_name' = m.display_name, 'convite mostra o perfil de ' || m.display_name);
    perform public.consume_invite(tok, uid);
    perform pg_temp.expect(public.invite_info(tok) is null, 'convite de ' || m.display_name || ' não pode ser reutilizado');
  end loop;
end $$;

-- 2) cada uma monta e publica o próprio quiz (5 perguntas: single, multi, scale, open, true_false)
do $$
declare m record; v uuid; q uuid; o uuid[]; i int; pub int;
begin
  for m in select * from public.members order by position loop
    perform pg_temp.act(m.slug);
    v := public.ensure_quiz_draft();
    perform pg_temp.expect((select count(*) from public.questions where quiz_version_id = v) = 45, m.slug || ' recebeu as 45 perguntas padrão');
    begin
      perform public.publish_quiz();
      raise exception 'deveria bloquear publicação incompleta';
    exception when others then
      perform pg_temp.expect(sqlerrm like '%precisam ser completadas%', 'publicação bloqueada com perguntas incompletas');
    end;
    delete from public.questions where quiz_version_id = v and position > 5;
    -- q1 single
    select id into q from public.questions where quiz_version_id = v and position = 1;
    update public.question_options set label = 'Opção ' || position where question_id = q;
    select array_agg(id order by position) into o from public.question_options where question_id = q;
    insert into public.answer_keys(question_id, option_ids) values (q, array[o[1]]);
    -- q2 multi
    select id into q from public.questions where quiz_version_id = v and position = 2;
    update public.questions set type = 'multi' where id = q;
    update public.question_options set label = 'M' || position where question_id = q;
    select array_agg(id order by position) into o from public.question_options where question_id = q;
    insert into public.answer_keys(question_id, option_ids) values (q, array[o[1], o[2]]);
    -- q3 scale
    select id into q from public.questions where quiz_version_id = v and position = 3;
    update public.questions set type = 'scale' where id = q;
    delete from public.question_options where question_id = q;
    insert into public.answer_keys(question_id, scale_value) values (q, 4);
    -- q4 open
    select id into q from public.questions where quiz_version_id = v and position = 4;
    update public.questions set type = 'open', manual_review = true where id = q;
    delete from public.question_options where question_id = q;
    insert into public.answer_keys(question_id, accepted_texts) values (q, array['Sushi de salmão', 'sushi']);
    -- q5 true/false
    select id into q from public.questions where quiz_version_id = v and position = 5;
    update public.questions set type = 'true_false' where id = q;
    delete from public.question_options where question_id = q;
    insert into public.question_options(question_id, position, label) values (q, 0, 'Verdadeiro'), (q, 1, 'Falso');
    select array_agg(id order by position) into o from public.question_options where question_id = q;
    insert into public.answer_keys(question_id, option_ids) values (q, array[o[2]]);
    pub := public.publish_quiz();
    perform pg_temp.expect(pub = 1, m.slug || ' publicou a versão 1');
  end loop;
end $$;

-- 3) RLS: Sara não lê o gabarito da Hay; Hay (admin) não lê o gabarito da Sara
select pg_temp.act('sara');
set local role authenticated;
select pg_temp.expect((select count(*) from public.answer_keys k join public.questions q on q.id = k.question_id
  join public.quiz_versions v on v.id = q.quiz_version_id join public.quizzes z on z.id = v.quiz_id
  join public.members m on m.id = z.member_id where m.slug = 'hay') = 0, 'Sara NÃO enxerga o gabarito da Hay');
select pg_temp.expect((select count(*) from public.answer_keys) = 5, 'Sara enxerga só o próprio gabarito (5)');
select pg_temp.expect((select count(*) from public.questions q join public.quiz_versions v on v.id = q.quiz_version_id
  join public.quizzes z on z.id = v.quiz_id join public.members m on m.id = z.member_id where m.slug = 'hay') = 5,
  'Sara lê as perguntas publicadas da Hay');
reset role;
select pg_temp.act('hay');
set local role authenticated;
select pg_temp.expect((select count(*) from public.answer_keys) = 5, 'Hay (admin) também só vê o próprio gabarito');
-- tentativa de alterar papel por fora
do $$ begin
  update public.members set role = 'admin' where slug = 'hay';
exception when others then null; end $$;
reset role;
select pg_temp.act('sara');
set local role authenticated;
do $$ begin
  update public.members set role = 'admin' where id = public.current_member_id();
  raise exception 'deveria bloquear';
exception when others then
  perform pg_temp.expect(sqlerrm like '%administração%', 'Sara não consegue se promover a admin');
end $$;
select pg_temp.expect((select count(*) from public.members where slug = 'tory' and bio is null) = 1, 'leitura de perfis do grupo');
update public.members set bio = 'tentando editar a Tory' where slug = 'tory';
reset role;
select pg_temp.expect((select bio from public.members where slug = 'tory') is null, 'Sara não edita o perfil da Tory');

-- 4) Sara responde o quiz da Hay: acerta tudo menos a escala (5 vs 4) e responde aberta "SUSHI"
do $$
declare att uuid; v uuid; q record; o uuid[]; hay uuid := (select id from public.members where slug = 'hay');
begin
  perform pg_temp.act('sara');
  att := public.start_quiz_attempt(hay);
  select quiz_version_id into v from public.quiz_attempts where id = att;
  for q in select * from public.questions where quiz_version_id = v order by position loop
    select array_agg(id order by position) into o from public.question_options where question_id = q.id;
    if q.position = 1 then perform public.save_quiz_answer(att, q.id, array[o[1]]);
    elsif q.position = 2 then perform public.save_quiz_answer(att, q.id, array[o[1]]);  -- 1 de 2 → jaccard 0.5
    elsif q.position = 3 then perform public.save_quiz_answer(att, q.id, '{}', 5);    -- 1 - 1/4 = 0.75
    elsif q.position = 4 then perform public.save_quiz_answer(att, q.id, '{}', null, '  SÚSHI ');
    else perform public.save_quiz_answer(att, q.id, array[o[2]]); end if;
  end loop;
  perform public.complete_quiz_attempt(att);
  perform pg_temp.expect((select round(avg(score),4) from public.answer_grades g join public.quiz_answers a on a.id = g.answer_id
    where a.attempt_id = att) = 0.85, 'nota da Sara no quiz da Hay = 85% (1+0.5+0.75+1+1)/5');
end $$;

-- 5) Notas não vazam antes da liberação
select pg_temp.act('sara');
set local role authenticated;
select pg_temp.expect((select count(*) from public.answer_grades) = 0, 'Sara NÃO vê as próprias notas antes da liberação');
select pg_temp.expect(public.get_round_raw((select id from public.rounds where number = 1)) is null, 'resultados bloqueados antes da liberação');
select pg_temp.expect((public.get_round_progress()->'pairs'->0->>'status') = 'completed', 'progresso mostra quiz concluído');
reset role;
select pg_temp.act('hay');
set local role authenticated;
select pg_temp.expect((select count(*) from public.answer_grades) = 5, 'Hay vê as notas do próprio quiz (para correção manual)');
reset role;

-- 6) Todas respondem todos os quizzes (gabarito perfeito para Bre→Tory, aberto manual para Maddy→Hay)
do $$
declare g record; t record; att uuid; q record; o uuid[]; k public.answer_keys;
begin
  for g in select * from public.members order by position loop
    for t in select * from public.members where id <> g.id order by position loop
      if g.slug = 'sara' and t.slug = 'hay' then continue; end if;
      perform pg_temp.act(g.slug);
      att := public.start_quiz_attempt(t.id);
      for q in select qq.* from public.questions qq join public.quiz_attempts a on a.quiz_version_id = qq.quiz_version_id
               where a.id = att order by position loop
        select * into k from public.answer_keys where question_id = q.id;
        select array_agg(id order by position) into o from public.question_options where question_id = q.id;
        if q.type = 'scale' then perform public.save_quiz_answer(att, q.id, '{}', case when g.slug = 'bre' then 4 else 1 end);
        elsif q.type = 'open' then perform public.save_quiz_answer(att, q.id, '{}', null, case when g.slug = 'maddy' then 'temaki' else 'sushi' end);
        elsif g.slug = 'bre' then perform public.save_quiz_answer(att, q.id, k.option_ids);
        else perform public.save_quiz_answer(att, q.id, array[o[cardinality(o)]]); end if;
      end loop;
      perform public.complete_quiz_attempt(att);
    end loop;
  end loop;
end $$;
select pg_temp.expect((select count(*) from public.answer_grades where status = 'pending') = 4, 'respostas abertas não reconhecidas ficam aguardando correção manual (4)');
do $$ declare a uuid; begin
  perform pg_temp.act('hay');
  select qa.id into a from public.quiz_answers qa join public.quiz_attempts at on at.id = qa.attempt_id
    join public.members m on m.id = at.guesser_id join public.answer_grades g on g.answer_id = qa.id
    where m.slug = 'maddy' and at.target_id = public.current_member_id() and g.status = 'pending';
  perform public.grade_open_answer(a, true);
  perform pg_temp.expect((select score from public.answer_grades where answer_id = a) = 1, 'Hay aceitou manualmente "temaki" da Maddy');
  perform pg_temp.act('sara');
  begin
    perform public.grade_open_answer(a, false);
    raise exception 'deveria bloquear';
  exception when others then perform pg_temp.expect(sqlerrm like '%próprio quiz%', 'Sara não corrige o quiz da Hay'); end;
end $$;

-- 7) Compatibilidade: todas respondem; Hay e Sara iguais em tudo
do $$
declare m record; q record; o uuid[];
begin
  for m in select * from public.members order by position loop
    perform pg_temp.act(m.slug);
    for q in select qq.* from public.questions qq join public.rounds r on r.compat_version_id = qq.compat_version_id where r.number = 1 loop
      select array_agg(id order by position) into o from public.question_options where question_id = q.id;
      if q.type = 'scale' then
        perform public.save_compat_response(q.id, '{}', case when m.slug in ('hay','sara') then 3 else m.position + 1 end);
      else
        perform public.save_compat_response(q.id, array[o[case when m.slug in ('hay','sara') then 1 else 1 + (m.position % cardinality(o)) end]]);
      end if;
    end loop;
    perform public.submit_compat();
  end loop;
end $$;
select pg_temp.expect((select count(*) from public.compat_submissions) = 5, 'as 5 concluíram a compatibilidade');
select pg_temp.expect((select count(*) from public.notifications where type = 'ready_for_match') = 20, 'avisos "pronta para descobrir o match" (5 × 4)');

-- 8) Previsão + liberação pela admin
do $$ begin
  perform pg_temp.act('sara');
  perform public.save_prediction((select id from public.members where slug = 'hay'),
    jsonb_build_object((select id from public.members where slug = 'hay')::text, 70));
  perform pg_temp.act('sara');
  begin
    perform public.admin_reveal_round((select id from public.rounds where number = 1));
    raise exception 'deveria bloquear';
  exception when others then perform pg_temp.expect(sqlerrm like '%administradora%', 'Sara não libera resultados'); end;
  perform pg_temp.act('hay');
  perform public.admin_reveal_round((select id from public.rounds where number = 1));
  perform pg_temp.act('sara');
  perform pg_temp.expect(jsonb_array_length(public.get_round_raw((select id from public.rounds where number = 1))->'quiz_attempts') = 20,
    'após liberar: dados brutos com as 20 tentativas');
  begin
    perform public.save_prediction((select id from public.members where slug = 'bre'));
    raise exception 'deveria bloquear';
  exception when others then perform pg_temp.expect(sqlerrm like '%apostas estão fechadas%', 'apostas fecham após a revelação'); end;
end $$;

-- 9) Nova versão do quiz não altera respostas antigas; nova rodada congela a anterior
do $$
declare v uuid; q uuid; old_raw jsonb; new_round uuid; r1 uuid := (select id from public.rounds where number = 1);
begin
  perform pg_temp.act('hay');
  old_raw := public.get_round_raw(r1);
  v := public.ensure_quiz_draft();
  perform pg_temp.expect((select count(*) from public.questions where quiz_version_id = v) = 5, 'rascunho v2 clonado da v1');
  perform pg_temp.expect((select count(*) from public.answer_keys k join public.questions qq on qq.id = k.question_id where qq.quiz_version_id = v) = 5, 'gabarito clonado junto');
  begin perform public.publish_quiz(); raise exception 'x';
  exception when others then perform pg_temp.expect(sqlerrm like '%Nada mudou%', 'não publica versão idêntica'); end;
  update public.questions set prompt = prompt || ' (editada)' where quiz_version_id = v and position = 1;
  perform pg_temp.expect(public.publish_quiz() = 2, 'Hay publicou a v2');
  new_round := public.admin_create_round('Rodada 2', null);
  perform pg_temp.expect((select status from public.rounds where id = r1) = 'closed', 'criar rodada 2 encerra e congela a rodada 1');
  -- muda pesos para rodadas futuras: não afeta a rodada 1
  perform public.admin_update_group(null, null, (select settings from public.groups) || '{"default_weights":{"affinity":60,"knows_them":20,"knows_me":20}}');
  perform pg_temp.expect((public.get_round_raw(r1)->'round'->'weights'->>'affinity') = '50', 'pesos da rodada 1 continuam 50/25/25');
  perform pg_temp.expect((public.get_round_raw(r1)->'quiz_attempts') = (old_raw->'quiz_attempts'), 'tentativas da rodada 1 inalteradas após nova versão');
  perform pg_temp.act('sara');
  perform pg_temp.expect(public.copy_previous_compat() > 0, 'Sara reaproveitou respostas de compatibilidade na rodada 2');
end $$;

select pg_temp.expect((select count(*) from public.achievements) > 0, 'conquistas registradas: ' || (select string_agg(distinct code, ', ') from public.achievements));
select pg_temp.expect((select count(*) from public.notifications) > 0, 'notificações registradas: ' || (select count(*) from public.notifications));

-- Exporta os dados brutos da rodada 1 para o teste do algoritmo (TS)
select pg_temp.act('hay');
\pset tuples_only on
\pset format unaligned
\o supabase/tests/.round1_raw.json
select public.get_round_raw((select id from public.rounds where number = 1))::text;
\o
\pset tuples_only off
\pset format aligned
rollback;
