-- ════════════════════════════════════════════════════════════════════
--  Dados iniciais do clube: grupo, 5 integrantes, banco de perguntas
--  padrão (sem respostas: cada amiga preenche as suas), banco de
--  sugestões, questionário de compatibilidade v1 e a Rodada 1.
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  g uuid; cv uuid; pos int := 0; q record;
begin
  if exists (select 1 from public.groups) then return; end if;

  insert into public.groups(name, slogan, settings) values (
    'Besties Match Club', 'How well do we really know each other?',
    jsonb_build_object(
      'texts', jsonb_build_object(
        'opening', 'Five girls. One friendship. Endless stories.',
        'welcome', 'Bem-vindas ao nosso cantinho secreto! Aqui vamos descobrir quem realmente conhece quem.',
        'reveal_intro', 'The results are in…',
        'reveal_question', 'Será que sua bestie match é quem você imagina?'),
      'theme', jsonb_build_object('accent', '#EB76AD', 'paper', '#FFF8F2'),
      'features', jsonb_build_object('predictions', true, 'memories', true, 'universe', true, 'awards', true, 'music', true, 'sounds', true),
      'default_weights', jsonb_build_object('affinity', 50, 'knows_them', 25, 'knows_me', 25)
    )) returning id into g;

  insert into public.members(group_id, slug, display_name, emoji, color, role, position) values
    (g, 'hay',   'Hay',   '🦋', '#B79CEB', 'admin',  0),
    (g, 'sara',  'Sara',  '🌸', '#EB76AD', 'member', 1),
    (g, 'bre',   'Bre',   '🫧', '#8EC5F0', 'member', 2),
    (g, 'tory',  'Tory',  '🍒', '#D43C60', 'member', 3),
    (g, 'maddy', 'Maddy', '🌻', '#F2C94C', 'member', 4);

  -- ── Banco padrão (45 perguntas) ──
  insert into public.question_templates(group_id, kind, category, type, prompt, options, position)
  select g, 'default', c, t, p, o, row_number() over () from (values
    ('O básico sobre mim','single','Qual é a minha cor favorita?', '{}'::text[]),
    ('O básico sobre mim','single','Qual é a minha comida favorita?', '{}'),
    ('O básico sobre mim','single','Qual é o meu maior medo?', '{}'),
    ('O básico sobre mim','single','Qual é o meu filme favorito?', '{}'),
    ('O básico sobre mim','single','Qual é a minha série favorita?', '{}'),
    ('O básico sobre mim','single','Qual é a minha cantora ou cantor favorito?', '{}'),
    ('O básico sobre mim','single','Qual é a minha música favorita?', '{}'),
    ('O básico sobre mim','single','Qual é o meu doce favorito?', '{}'),
    ('O básico sobre mim','single','Qual é o meu restaurante favorito?', '{}'),
    ('O básico sobre mim','single','Qual é o meu lugar dos sonhos?', '{}'),
    ('Minha personalidade','single','O que mais me irrita?', '{}'),
    ('Minha personalidade','single','Qual é a minha maior qualidade?', '{}'),
    ('Minha personalidade','single','Qual é a minha mania mais estranha?', '{}'),
    ('Minha personalidade','single','O que mais me deixa feliz?', '{}'),
    ('Minha personalidade','single','Como eu ajo quando estou triste?', '{}'),
    ('Minha personalidade','single','O que eu faço quando estou com raiva?', '{}'),
    ('Minha personalidade','single','Sou mais introvertida ou extrovertida?', '{"Introvertida","Extrovertida","Ambivertida, depende do dia"}'),
    ('Minha personalidade','single','Qual é a minha linguagem de amor?', '{"Palavras de afirmação","Tempo de qualidade","Presentes","Atos de serviço","Toque físico"}'),
    ('Minha personalidade','open','Qual é a minha maior insegurança que me sinto confortável em compartilhar?', '{}'),
    ('Minha personalidade','single','Qual é o meu hábito mais marcante?', '{}'),
    ('Sonhos e futuro','single','Qual é a minha viagem dos sonhos?', '{}'),
    ('Sonhos e futuro','single','Qual é o meu maior objetivo atualmente?', '{}'),
    ('Sonhos e futuro','single','Onde eu gostaria de morar?', '{}'),
    ('Sonhos e futuro','single','Qual seria meu emprego dos sonhos?', '{}'),
    ('Sonhos e futuro','single','O que eu faria se ganhasse um milhão de reais?', '{}'),
    ('Perguntas engraçadas','open','Qual frase eu mais falo?', '{}'),
    ('Perguntas engraçadas','single','Qual é a coisa mais aleatória que eu faria?', '{}'),
    ('Perguntas engraçadas','single','Qual aplicativo eu mais uso?', '{}'),
    ('Perguntas engraçadas','single','O que eu compraria sem precisar?', '{}'),
    ('Perguntas engraçadas','single','Qual seria o motivo mais provável de eu chegar atrasada?', '{}'),
    ('Perguntas engraçadas','single','Qual personagem fictício mais combina comigo?', '{}'),
    ('Perguntas engraçadas','single','Qual é a minha desculpa clássica?', '{}'),
    ('Perguntas engraçadas','single','Qual é o meu maior vício cotidiano?', '{}'),
    ('Perguntas engraçadas','single','O que eu faria primeiro durante um apocalipse zumbi?', '{}'),
    ('Perguntas engraçadas','single','Qual meme mais me representa?', '{}'),
    ('Amizade','single','O que eu mais valorizo em uma amizade?', '{}'),
    ('Amizade','single','Qual seria o rolê perfeito para mim?', '{}'),
    ('Amizade','multi','Como eu demonstro carinho pelas minhas amigas?', '{}'),
    ('Amizade','single','O que eu mais gosto de receber de presente?', '{}'),
    ('Amizade','single','O que mais me faz sentir acolhida?', '{}'),
    ('Amizade','open','Qual é a minha memória favorita com o grupo?', '{}'),
    ('Amizade','single','Qual seria meu programa ideal em uma viagem entre amigas?', '{}'),
    ('Amizade','single','O que eu faria para animar uma amiga triste?', '{}'),
    ('Amizade','single','Que tipo de mensagem eu mais envio no grupo?', '{"Áudio de 5 minutos","Figurinha","Meme","Textão","Só reajo com emoji"}'),
    ('Amizade','single','Qual seria meu papel em uma viagem com as meninas?', '{"A organizadora","A fotógrafa","A que topa tudo","A que demora para se arrumar","A DJ do carro"}')
  ) as v(c, t, p, o);

  -- ── Banco de sugestões (para quando faltar criatividade) ──
  insert into public.question_templates(group_id, kind, category, type, prompt, options, position)
  select g, 'suggestion', c, t, p, o, row_number() over () from (values
    ('O básico sobre mim','single','Qual é o meu perfume ou cheiro favorito?', '{}'::text[]),
    ('O básico sobre mim','single','Qual é a minha estação do ano favorita?', '{"Verão","Outono","Inverno","Primavera"}'),
    ('O básico sobre mim','single','Qual é o meu animal favorito?', '{}'),
    ('O básico sobre mim','single','Qual é o meu pedido clássico no delivery?', '{}'),
    ('O básico sobre mim','single','Qual é a minha bebida favorita?', '{}'),
    ('O básico sobre mim','true_false','Eu já chorei vendo um filme de animação.', '{}'),
    ('O básico sobre mim','true_false','Eu durmo com meia.', '{}'),
    ('O básico sobre mim','scale','De 1 a 5, o quanto eu amo acordar cedo?', '{}'),
    ('Minha personalidade','scale','De 1 a 5, o quanto eu sou dramática?', '{}'),
    ('Minha personalidade','scale','De 1 a 5, o quanto eu sou competitiva?', '{}'),
    ('Minha personalidade','single','Qual é o meu signo?', '{"Áries","Touro","Gêmeos","Câncer","Leão","Virgem","Libra","Escorpião","Sagitário","Capricórnio","Aquário","Peixes"}'),
    ('Minha personalidade','single','Qual emoji eu mais uso?', '{}'),
    ('Minha personalidade','multi','Quais dessas palavras me descrevem?', '{"Carinhosa","Engraçada","Teimosa","Organizada","Sonhadora","Ansiosa"}'),
    ('Minha personalidade','true_false','Eu choro com facilidade.', '{}'),
    ('Minha personalidade','single','Qual é a minha reação quando recebo uma surpresa?', '{}'),
    ('Sonhos e futuro','single','Qual nome eu daria para um pet?', '{}'),
    ('Sonhos e futuro','single','Qual seria o carro dos meus sonhos?', '{}'),
    ('Sonhos e futuro','open','Qual é uma coisa que eu quero aprender?', '{}'),
    ('Sonhos e futuro','single','Em que país eu gostaria de fazer intercâmbio?', '{}'),
    ('Perguntas engraçadas','single','Qual é a minha pior habilidade?', '{}'),
    ('Perguntas engraçadas','single','Qual seria meu nome artístico?', '{}'),
    ('Perguntas engraçadas','single','O que eu salvaria primeiro num incêndio?', '{}'),
    ('Perguntas engraçadas','single','Qual seria o título do filme da minha vida?', '{}'),
    ('Perguntas engraçadas','single','Qual é a minha comida mais estranha favorita?', '{}'),
    ('Perguntas engraçadas','true_false','Eu já mandei mensagem para a pessoa errada falando dela.', '{}'),
    ('Perguntas engraçadas','single','Qual seria minha profissão num reality show?', '{}'),
    ('Perguntas engraçadas','single','Qual figurinha eu mais mando?', '{}'),
    ('Amizade','single','Com quem do grupo eu dividiria um quarto numa viagem?', '{}'),
    ('Amizade','single','Qual música é a cara da nossa amizade?', '{}'),
    ('Amizade','single','Qual foi o primeiro rolê que eu fiz com o grupo?', '{}'),
    ('Amizade','scale','De 1 a 5, o quanto eu sou a amiga mãe do grupo?', '{}'),
    ('Amizade','single','Qual é o meu jeito favorito de comemorar aniversário?', '{}'),
    ('Amizade','multi','O que eu sempre levo na bolsa?', '{"Batom","Carregador","Chiclete","Fone","Álcool em gel","Lanchinho"}'),
    ('Amizade','true_false','Eu prefiro áudio a texto.', '{}'),
    ('Amizade','image_choice','Qual dessas fotos do grupo é a minha favorita?', '{}')
  ) as v(c, t, p, o);

  -- ── Questionário de compatibilidade v1 ──
  insert into public.compat_versions(group_id, version_number, status) values (g, 1, 'draft') returning id into cv;

  for q in select * from (values
    ('Personalidade','single','Numa festa, você geralmente é…', '{"A que puxa todo mundo pra dançar","A que fica num cantinho conversando","A DJ não oficial","A que quer ir embora às 23h"}'::text[], null::text, null::text),
    ('Diversão','single','Qual seria seu rolê perfeito?', '{"Shopping","Festa","Viagem","Ficar em casa conversando"}', null, null),
    ('Comportamento','single','Quando você está triste, prefere:', '{"Conversar com alguém","Ficar sozinha por um tempo","Sair para se distrair","Receber carinho"}', null, null),
    ('Amizade','single','Em uma viagem entre amigas, você seria:', '{"A organizadora","A fotógrafa","A que topa tudo","A que demora para se arrumar"}', null, null),
    ('Estética','single','Qual estética mais combina com você?', '{"Clean girl","Y2K","Coquette","Streetwear"}', null, null),
    ('Música','single','O que não pode faltar na playlist do grupo?', '{"Pop internacional","Funk","Sertanejo","Indie / alternativo","MPB e pagode"}', null, null),
    ('Filmes','single','Noite de filme ideal:', '{"Comédia romântica","Terror","Drama de chorar","Animação"}', null, null),
    ('Hábitos','single','Você é mais:', '{"Pessoa da manhã","Pessoa da noite","Depende do café","Durmo a qualquer hora"}', null, null),
    ('Hábitos','scale','O quanto você é pontual?', '{}', 'Sempre atrasada', 'Chego antes de todo mundo'),
    ('Conflitos','single','Quando rola um desentendimento no grupo, você:', '{"Resolve na hora conversando","Espera a poeira baixar","Manda um áudio de 7 minutos","Finge que nada aconteceu"}', null, null),
    ('Carinho','multi','Como você mais gosta de demonstrar carinho?', '{"Mensagens fofas","Presentes","Abraços","Fazendo favores","Passando tempo junto"}', null, null),
    ('Carinho','single','E como você mais gosta de receber carinho?', '{"Mensagens fofas","Presentes","Abraços","Fazendo favores","Passando tempo junto"}', null, null),
    ('Sonhos','single','Seu futuro ideal se parece com:', '{"Carreira de sucesso numa cidade grande","Casinha tranquila cheia de bichos","Viajando pelo mundo","Família grande e casa cheia"}', null, null),
    ('Estilo de vida','single','Fim de semana perfeito:', '{"Praia","Maratona de série","Rolê com as amigas","Dormir até tarde"}', null, null),
    ('Humor','single','Seu tipo de humor:', '{"Memes e figurinhas","Ironia e sarcasmo","Piadas ruins de propósito","Rio de tudo"}', null, null),
    ('Preferências','single','Doce ou salgado?', '{"Doce sempre","Salgado sempre","Os dois juntos","Depende do humor"}', null, null),
    ('Preferências','single','Café, chá ou nenhum?', '{"Café","Chá","Matcha","Nenhum"}', null, null),
    ('Hipotéticas','single','Se ganhasse um superpoder, seria:', '{"Teletransporte","Ler mentes","Voltar no tempo","Ficar invisível"}', null, null),
    ('Hipotéticas','single','Apocalipse zumbi: qual seria o seu papel?', '{"A líder","A que estoca comida","A que morre primeiro","A que faz amizade com os zumbis"}', null, null),
    ('Amizade','scale','O quanto você conta tudo para as amigas?', '{}', 'Guardo pra mim', 'Conto até o que sonhei'),
    ('Amizade','single','O que é mais importante numa amizade?', '{"Lealdade","Sinceridade","Diversão","Presença nos momentos difíceis"}', null, null),
    ('Comportamento','single','Chegou mensagem no grupo. Você:', '{"Responde na hora","Visualiza e responde depois","Manda figurinha","Só aparece quando marcam"}', null, null),
    ('Personalidade','scale','O quanto você é dramática?', '{}', 'Zero drama', 'Novela das nove'),
    ('Gostos','multi','Quais desses programas você ama?', '{"Karaokê","Piquenique","Show","Spa day","Brechó","Cozinhar juntas"}', null, null),
    ('Estilo de vida','single','Seu quarto agora está:', '{"Impecável","Caos organizado","Só caos","Prefiro não comentar"}', null, null),
    ('Diversão','single','Jogo favorito para jogar em grupo:', '{"Verdade ou desafio","Uno","Imagem & Ação","Quiz como este"}', null, null),
    ('Sonhos','single','Viagem dos sonhos com as meninas:', '{"Paris","Nova York","Ilhas gregas","Mochilão pela América do Sul"}', null, null),
    ('Estética','single','Sua cor de esmalte mais usada:', '{"Nude ou rosinha","Vermelho","Preto","Colorido / nail art"}', null, null),
    ('Música','scale','O quanto você canta alto no carro?', '{}', 'Só mexo a boca', 'Show ao vivo'),
    ('Filmes','single','Num filme de adolescente, você seria:', '{"A protagonista","A melhor amiga engraçada","A rainha da escola","A misteriosa"}', null, null),
    ('Conflitos','single','Uma amiga chegou atrasada de novo. Você:', '{"Nem liga","Faz piada","Fica chateada mas não fala","Fala na hora"}', null, null),
    ('Hábitos','single','Quantas abas e apps abertos agora?', '{"Pouquíssimos","Uns dez","Perdi a conta","Fecho tudo sempre"}', null, null),
    ('Preferências','single','Estação favorita:', '{"Verão","Inverno","Outono estético","Primavera florida"}', null, null),
    ('Carinho','single','O presente que mais te ganha:', '{"Algo feito à mão","Uma cartinha","Comida","Algo que eu comentei uma vez"}', null, null),
    ('Hipotéticas','single','Tatuagem de amizade com o grupo?', '{"Sim, agora!","Talvez","Só se for pequenininha","Nunca"}', null, null),
    ('Personalidade','single','Signo: verdade absoluta ou só pros memes?', '{"Acredito muito","Só pros memes","Não ligo","Depende se combina comigo"}', null, null)
  ) as v(cat, typ, prompt, opts, lo, hi) loop
    pos := pos + 1;
    perform public._seed_question(null, cv, pos, q.cat, q.typ, q.prompt, q.opts);
    if q.typ = 'scale' then
      update public.questions set scale_min_label = q.lo, scale_max_label = q.hi
      where compat_version_id = cv and position = pos;
    end if;
  end loop;

  update public.compat_versions set status = 'published', published_at = now(), dirty = false where id = cv;

  insert into public.rounds(group_id, number, title, compat_version_id, weights)
  values (g, 1, 'Primeira temporada', cv, '{"affinity":50,"knows_them":25,"knows_me":25}');
end $$;
