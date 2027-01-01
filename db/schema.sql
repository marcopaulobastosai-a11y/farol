-- Farol — esquema da base de dados (PostgreSQL)
-- Todo o conteúdo da aplicação vive aqui; o frontend não tem dados embebidos.

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS people (
  id     SERIAL PRIMARY KEY,
  code   TEXT UNIQUE NOT NULL,
  name   TEXT NOT NULL,
  role   TEXT,
  initials TEXT,
  color  TEXT NOT NULL DEFAULT 'var(--c1)',
  note   TEXT,
  in_household BOOLEAN NOT NULL DEFAULT TRUE,
  sort   INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS calendars (
  id    SERIAL PRIMARY KEY,
  code  TEXT UNIQUE NOT NULL,
  name  TEXT NOT NULL,
  color TEXT NOT NULL,
  sort  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS events (
  id        SERIAL PRIMARY KEY,
  day       DATE NOT NULL,
  at        TEXT,
  title     TEXT NOT NULL,
  calendar  TEXT NOT NULL REFERENCES calendars(code) ON DELETE CASCADE,
  detail    TEXT,
  sort      INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS events_day_idx ON events(day);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  scope TEXT NOT NULL,           -- hoje | familia | projetos
  title TEXT NOT NULL,
  tag TEXT, tag_level TEXT,
  done BOOLEAN NOT NULL DEFAULT FALSE,
  sort INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT,
  status_label TEXT, status_level TEXT, progress INT NOT NULL DEFAULT 0,
  milestone TEXT, hours_4w NUMERIC, sort INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, entity TEXT,
  valid_until TEXT, status_label TEXT, status_level TEXT, sort INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, body TEXT NOT NULL
);

-- ===========================================================================
-- GESTÃO DE TAREFAS — pessoas, projetos e tarefas reais
-- ===========================================================================
-- origin marcava de onde vinha cada linha enquanto houve maqueta. A maqueta
-- acabou e o seed foi apagado: hoje tudo o que está na base é real, e é esse
-- o valor por omissão. A coluna fica porque as consultas filtram por ela.

ALTER TABLE people ADD COLUMN IF NOT EXISTS full_name     TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS kind          TEXT NOT NULL DEFAULT 'adulto';
ALTER TABLE people ADD COLUMN IF NOT EXISTS can_own_tasks BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS active        BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS origin        TEXT NOT NULL DEFAULT 'real';
-- kind: 'adulto' | 'crianca' | 'familiar' | 'animal'

ALTER TABLE projects ADD COLUMN IF NOT EXISTS area       TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS status     TEXT NOT NULL DEFAULT 'ativo';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS started_on DATE;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS target_on  DATE;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS closed_on  DATE;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS origin     TEXT NOT NULL DEFAULT 'real';
-- status: 'ativo' | 'pausado' | 'concluido' | 'arquivado'

CREATE TABLE IF NOT EXISTS project_members (
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  person_id   INTEGER NOT NULL REFERENCES people(id)   ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'participante',
  PRIMARY KEY (project_id, person_id)
);
-- member_role: 'responsavel' | 'participante' | 'informado'

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS notes        TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS area         TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_id   INTEGER REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS owner_id     INTEGER REFERENCES people(id)   ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS status       TEXT NOT NULL DEFAULT 'aberta';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS priority     TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_on       DATE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_time     TIME;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat_every TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_at   TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS origin       TEXT NOT NULL DEFAULT 'real';
ALTER TABLE tasks ALTER COLUMN scope DROP NOT NULL;
-- status:   'aberta' | 'em_curso' | 'concluida' | 'cancelada'
-- priority: 'baixa' | 'normal' | 'alta'

CREATE TABLE IF NOT EXISTS task_subjects (
  task_id   INTEGER NOT NULL REFERENCES tasks(id)  ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);

CREATE INDEX IF NOT EXISTS tasks_due_idx     ON tasks (due_on) WHERE status IN ('aberta','em_curso');
CREATE INDEX IF NOT EXISTS tasks_owner_idx   ON tasks (owner_id);
CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks (project_id);
CREATE INDEX IF NOT EXISTS tasks_origin_idx  ON tasks (origin);
CREATE INDEX IF NOT EXISTS people_origin_idx ON people (origin);

-- As linhas antigas usavam só o booleano done; alinhar o status com ele.
UPDATE tasks SET status = 'concluida' WHERE done AND status = 'aberta';


-- Farol — Inbox (caixa de entrada) e destinos da triagem
-- Para acrescentar ao fim de db/schema.sql.
-- Só estrutura: nenhum dado pessoal, pode ir para o repositório público.


-- ---------------------------------------------------------------------------
-- 1. INBOX
-- ---------------------------------------------------------------------------
-- Captura sem decidir. Um item entra por triar e fica assim até alguém dizer
-- o que é. O ficheiro vive no volume do Railway; aqui guarda-se só o caminho.
--
CREATE TABLE IF NOT EXISTS inbox_items (
  id           SERIAL PRIMARY KEY,
  kind         TEXT NOT NULL DEFAULT 'ficheiro',
  title        TEXT,
  note         TEXT,

  -- ficheiro no volume
  file_path    TEXT,
  file_name    TEXT,
  mime_type    TEXT,
  byte_size    BIGINT,
  checksum     TEXT,

  captured_by  INTEGER REFERENCES people(id) ON DELETE SET NULL,
  captured_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  status       TEXT NOT NULL DEFAULT 'por_triar',
  resolved_at  TIMESTAMPTZ,

  store        TEXT NOT NULL DEFAULT 'inbox',
  origin       TEXT NOT NULL DEFAULT 'real'
);

ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS store TEXT NOT NULL DEFAULT 'inbox';

-- store: 'inbox' (bucket temporário, por triar) | 'arquivo' (já catalogado)
--   Depois da triagem o objecto muda de bucket e esta coluna acompanha.
--   Se a mudança falhar, o item fica catalogado com store='inbox' — visível,
--   e recuperável, em vez de silenciosamente perdido.

-- kind:   'ficheiro' | 'nota'   (uma nota rápida sem anexo também é captura)
-- status: 'por_triar' | 'catalogado' | 'descartado'
--
-- file_path: caminho relativo dentro do volume, no formato AAAA/MM/uuid.ext
--   O nome original fica em file_name. Nunca usar o nome original no disco:
--   evita colisões e nomes com dados pessoais no caminho.
-- checksum: sha256 do ficheiro, para apanhar a mesma foto enviada duas vezes.

CREATE INDEX IF NOT EXISTS inbox_por_triar_idx
  ON inbox_items (captured_at DESC) WHERE status = 'por_triar';

CREATE INDEX IF NOT EXISTS inbox_checksum_idx ON inbox_items (checksum);


-- ---------------------------------------------------------------------------
-- 2. LIGAÇÕES DA TRIAGEM
-- ---------------------------------------------------------------------------
-- Um item pode dar origem a mais do que uma coisa. O talão da máquina de lavar
-- é despesa, é garantia e é documento — os três ao mesmo tempo. Por isso uma
-- tabela de ligação em vez de um par resolved_as/resolved_id no item.

CREATE TABLE IF NOT EXISTS inbox_links (
  inbox_id    INTEGER NOT NULL REFERENCES inbox_items(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id   INTEGER NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (inbox_id, target_type, target_id)
);

-- target_type: 'tarefa' | 'evento' | 'documento' | 'despesa'
--
-- Sem chave estrangeira, porque aponta para quatro tabelas diferentes.
-- A aplicação é responsável por manter isto coerente; em troca, ver o
-- ficheiro de uma tarefa é uma consulta directa:
--
--   SELECT i.* FROM inbox_items i
--     JOIN inbox_links l ON l.inbox_id = i.id
--    WHERE l.target_type = 'tarefa' AND l.target_id = $1;

CREATE INDEX IF NOT EXISTS inbox_links_target_idx
  ON inbox_links (target_type, target_id);


-- ---------------------------------------------------------------------------
-- 3. DESPESAS (tabela nova)
-- ---------------------------------------------------------------------------
-- As tabelas de Finanças que existem são agregados de demonstração
-- (budget_categories, finance_summary). Falta o movimento individual.

CREATE TABLE IF NOT EXISTS expenses (
  id          SERIAL PRIMARY KEY,
  description TEXT NOT NULL,
  amount      NUMERIC(10,2) NOT NULL,
  spent_on    DATE NOT NULL,
  merchant    TEXT,
  category    TEXT,
  person_id   INTEGER REFERENCES people(id)   ON DELETE SET NULL,
  project_id  INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  note        TEXT,
  origin      TEXT NOT NULL DEFAULT 'real',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS expenses_spent_idx  ON expenses (spent_on DESC);
CREATE INDEX IF NOT EXISTS expenses_origin_idx ON expenses (origin);


-- ---------------------------------------------------------------------------
-- 4. origin TAMBÉM EM events E documents
-- ---------------------------------------------------------------------------
-- Nasceu para o seed não apagar o que a triagem produzia. O seed já não
-- existe; a coluna fica porque as consultas filtram por ela.

ALTER TABLE events    ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'real';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'real';

CREATE INDEX IF NOT EXISTS events_origin_idx    ON events (origin);
CREATE INDEX IF NOT EXISTS documents_origin_idx ON documents (origin);


-- ---------------------------------------------------------------------------
-- 5. VALIDADE A SÉRIO NOS DOCUMENTOS
-- ---------------------------------------------------------------------------
-- documents.valid_until é TEXT: serve para escrever «até 2027» num cartão,
-- não para calcular que o passaporte caduca daqui a três semanas.

ALTER TABLE documents ADD COLUMN IF NOT EXISTS valid_on  DATE;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS person_id INTEGER REFERENCES people(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS documents_valid_idx ON documents (valid_on);

-- ATENÇÃO — isto repete o problema que já existe em tasks (done + status):
-- ficam duas colunas a dizer a mesma coisa e o frontend continua a ler a
-- antiga. É aceitável como passo intermédio, mas a dívida fica registada:
-- quando o ecrã de Documentos for refeito, passa a ler valid_on e
-- valid_until desaparece. O mesmo vale para tasks.done.


-- ---------------------------------------------------------------------------
-- 7. SUGESTAO AUTOMATICA NA INBOX
-- ---------------------------------------------------------------------------
-- O modelo le o ficheiro e propoe o que ele e. A proposta fica guardada no
-- item e so se torna real quando alguem carrega em Catalogar: nada entra nas
-- tabelas de tarefas, eventos, documentos ou despesas sem confirmacao.

ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS ai_status TEXT NOT NULL DEFAULT 'nenhum';
ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS ai_json   JSONB;
ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS ai_at     TIMESTAMPTZ;
ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS ai_erro   TEXT;

-- ai_status: 'nenhum'    - nao foi analisado (nota sem ficheiro, ou sem chave)
--            'pendente'  - a analisar neste momento
--            'feito'     - ha proposta em ai_json
--            'falhou'    - tentou e correu mal; ai_erro diz porque
--
-- ai_json guarda a proposta tal como veio, incluindo a confianca por campo.
-- Fica no item mesmo depois de catalogado: serve para perceber, mais tarde,
-- se o modelo costuma acertar ou se ha campos que falha sempre.

CREATE INDEX IF NOT EXISTS inbox_ai_idx ON inbox_items (ai_status) WHERE ai_status = 'pendente';


-- A caixa de entrada tambem guarda de quem e o ficheiro. A catalogacao
-- automatica escreve aqui o que leu; o botao Pessoa, na caixa, corrige.
ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS person_id INTEGER REFERENCES people(id) ON DELETE SET NULL;

-- Um documento tem duas datas que nao se confundem: a do papel (issued_on)
-- e aquela em que deixa de valer (valid_on). A catalogacao automatica le as
-- duas em separado; antes metia a mesma nas duas.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS issued_on DATE;

-- Por ler ou lido. Enquanto read_at for NULL, o documento conta para o numero
-- que aparece ao lado de Documentos no menu.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- Contextos: as areas e as sub-areas, na mesma tabela
--
-- Uma area e um contexto sem pai; uma sub-area e um contexto com pai. So se
-- admitem dois niveis - a regra vive no src/contextos.js, porque uma arvore
-- funda transforma arrumar num exercicio de adivinhacao: se ha tres sitios
-- defensaveis para o mesmo papel, as onze da noite nao se arruma nada.
--
-- Os nomes reais (empresas, a casa, o carro) NAO entram aqui: este
-- repositorio e publico. Entram pela app, como as pessoas.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contexts (
  id         SERIAL PRIMARY KEY,
  slug       TEXT UNIQUE NOT NULL,
  name       TEXT NOT NULL,
  parent_id  INTEGER REFERENCES contexts(id) ON DELETE RESTRICT,
  note       TEXT,
  owner_id   INTEGER REFERENCES people(id) ON DELETE SET NULL,
  sort       INT NOT NULL DEFAULT 0,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contexts_parent_idx ON contexts (parent_id);

-- Uma sub-area pode ser uma empresa dele ou o sitio onde trabalha: nao se
-- espera a mesma papelada de uma e de outra. Vazio = nao e nenhuma das duas.
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS papel TEXT;

-- A papelada que se espera de uma sub-area. Nasce de um modelo (conforme o
-- papel), mas depois e dela: ele tira o que nao se aplica e acrescenta o que
-- faltou. Cada linha diz-se cumprida por um documento arrumado na sub-area -
-- encontrado pelo tipo e pelas palavras, ou escolhido a mao.
CREATE TABLE IF NOT EXISTS context_papelada (
  id           SERIAL PRIMARY KEY,
  context_id   INTEGER NOT NULL REFERENCES contexts(id) ON DELETE CASCADE,
  bloco        TEXT NOT NULL,
  titulo       TEXT NOT NULL,
  nota         TEXT,
  kind         TEXT,
  procura      TEXT,
  renova       TEXT,
  obrigatorio  BOOLEAN NOT NULL DEFAULT FALSE,
  dispensado   BOOLEAN NOT NULL DEFAULT FALSE,
  document_id  INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  sort         INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS context_papelada_ctx ON context_papelada (context_id);

-- Tudo o que se arruma aponta para um contexto.
ALTER TABLE tasks     ADD COLUMN IF NOT EXISTS context_id INTEGER REFERENCES contexts(id) ON DELETE SET NULL;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS context_id INTEGER REFERENCES contexts(id) ON DELETE SET NULL;
ALTER TABLE expenses  ADD COLUMN IF NOT EXISTS context_id INTEGER REFERENCES contexts(id) ON DELETE SET NULL;
ALTER TABLE projects  ADD COLUMN IF NOT EXISTS context_id INTEGER REFERENCES contexts(id) ON DELETE SET NULL;

-- Uma tarefa tem inicio e tem fim. O inicio nasce igual ao dia em que se
-- escreve a tarefa, mas muda-se: ha coisas que so comecam depois de outra.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS starts_on DATE;

-- Um projeto pode estar so planeado e a espera de outro. As obras da casa nao
-- podem chatear ninguem antes da escritura.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS depends_on_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;

-- Que tipo de papel e: cartao, contrato, apolice, declaracao, fatura. E um
-- filtro, nao uma pasta - assim <<cartoes a expirar>> e uma pergunta.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;

-- Documentos agarrados a uma tarefa.
CREATE TABLE IF NOT EXISTS task_documents (
  task_id     INTEGER NOT NULL REFERENCES tasks(id)     ON DELETE CASCADE,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, document_id)
);

-- A coluna area era texto solto. Sempre que o texto bater certo com o slug de
-- um contexto, a linha passa a apontar para ele. Corre a cada arranque, nao
-- estraga nada e nao precisa de saber nomes nenhuns.
UPDATE tasks t SET context_id = c.id FROM contexts c
 WHERE t.context_id IS NULL AND lower(trim(t.area)) = c.slug;
UPDATE projects p SET context_id = c.id FROM contexts c
 WHERE p.context_id IS NULL AND lower(trim(p.area)) = c.slug;

-- ---------------------------------------------------------------------------
-- Segunda limpeza: o que sobrou da maqueta nas tabelas sem coluna origin
--
-- A primeira limpeza so alcancou o que tinha origin. Ficaram 67 linhas
-- inventadas em Casa, Financas e Saude & rotinas: consumos de agua que
-- ninguem gastou, um orcamento de agosto, subscricoes que nao existem,
-- calendarios de pessoas que nao ha. Os ecras ficam - o desenho presta e um
-- dia enchem-se com o que e verdade. O que sai e a mentira.
--
-- attention e tiles saem tambem: o painel Hoje passou a calcular os dois a
-- partir de tarefas e documentos, e as tabelas deixaram de ser lidas.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t    text;
  alvo text[] := ARRAY['attention','tiles','maintenance','consumption','issues',
                       'assets','budget_categories','finance_summary','finance_alerts',
                       'subscriptions','credits','reserves','business_income',
                       'habits','habit_log','appointments','activity',
                       'archive_sources','support_routines','family_dates',
                       'event_sources','calendars'];
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'maqueta_removida') THEN
    RETURN;
  END IF;

  FOREACH t IN ARRAY alvo LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = t) THEN
      EXECUTE format('DELETE FROM %I', t);
    END IF;
  END LOOP;

  -- O texto dos avisos descrevia um comportamento que nao existe (30, 15 e 5
  -- dias); o Hoje avisa a 7 e a 30. Sai com o resto.
  DELETE FROM notes WHERE slug = 'docs_avisos';

  INSERT INTO settings (key, value)
  VALUES ('maqueta_removida', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] maqueta removida.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel remover a maqueta: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- As notas que sobraram falavam de numeros que ja nao existem: o tempo por
-- projecto, os 598 euros das subscricoes, a media de atividade, o sabado
-- vazio. Sai o que era descricao da maqueta; fica a nota que ensina a usar
-- a agenda, essa continua verdadeira.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'notas_maqueta_removidas') THEN
    RETURN;
  END IF;

  DELETE FROM notes WHERE slug IN ('projetos_tempo', 'subs_nota', 'saude_nota', 'agenda_carga');

  INSERT INTO settings (key, value)
  VALUES ('notas_maqueta_removidas', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] notas da maqueta removidas.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel remover as notas: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- Catalogar deixou de ser o mesmo que arrumar. A leitura automatica propoe,
-- o Marco aprova, e so entao o documento (ou a despesa) aparece nos ecras.
-- O que ja la estava antes desta mudanca conta como aprovado: ninguem vai
-- reaprovar o que ja tinha decidido.
-- ---------------------------------------------------------------------------
ALTER TABLE documents   ADD COLUMN IF NOT EXISTS aprovado BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE expenses    ADD COLUMN IF NOT EXISTS aprovado BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE inbox_items ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'aprovacao_em_vigor') THEN
    RETURN;
  END IF;

  UPDATE inbox_items
     SET approved_at = COALESCE(resolved_at, now())
   WHERE status = 'catalogado' AND approved_at IS NULL;

  INSERT INTO settings (key, value)
  VALUES ('aprovacao_em_vigor', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] aprovacao de documentos em vigor.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel preparar a aprovacao: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- As vinte e uma tabelas da maqueta ficaram vazias em 19 set 2026 e nenhuma
-- linha de codigo as volta a ler. Uma tabela vazia que ninguem le nao custa
-- nada a correr, mas custa a quem vier a seguir: parece que alguma coisa a
-- devia estar a encher. Saem.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'maqueta_sem_tabelas') THEN
    RETURN;
  END IF;

  DROP TABLE IF EXISTS
    attention, tiles, maintenance, consumption, issues, assets,
    budget_categories, finance_summary, finance_alerts, subscriptions,
    credits, reserves, business_income, habit_log, habits,
    appointments, activity, archive_sources, support_routines,
    family_dates, event_sources;

  INSERT INTO settings (key, value)
  VALUES ('maqueta_sem_tabelas', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] tabelas da maqueta removidas.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel remover as tabelas: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- Compromissos de cada pessoa
--
-- Um evento nao dizia de quem era: o calendario 'farol' e um so para a casa
-- inteira. Para a ficha de uma pessoa poder mostrar os seus compromissos, o
-- evento passa a apontar para as pessoas envolvidas - pode ser mais do que
-- uma (a consulta do pai e tambem a boleia de quem o leva).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_people (
  event_id  INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);
CREATE INDEX IF NOT EXISTS event_people_person_idx ON event_people (person_id);

-- Os eventos que ja nasceram da caixa de entrada herdam a pessoa do ficheiro
-- de onde vieram. Corre uma vez: depois disso, quem manda e a triagem.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'eventos_com_pessoa') THEN
    RETURN;
  END IF;

  INSERT INTO event_people (event_id, person_id)
  SELECT l.target_id, i.person_id
    FROM inbox_links l
    JOIN inbox_items i ON i.id = l.inbox_id
    JOIN events e      ON e.id = l.target_id
   WHERE l.target_type = 'evento' AND i.person_id IS NOT NULL
  ON CONFLICT DO NOTHING;

  INSERT INTO settings (key, value)
  VALUES ('eventos_com_pessoa', now()::text)
  ON CONFLICT (key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel ligar eventos a pessoas: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- Dados de cada pessoa
--
-- Ate aqui uma pessoa era um nome, uma cor e uma fotografia. Passa a guardar o
-- que a casa precisa de ter a mao: quando faz anos, como se fala com ela, os
-- numeros que se pedem em qualquer balcao (NIF, utente, documento de
-- identificacao) e a quem ligar numa aflicao.
--
-- O que so faz sentido para um tipo de pessoa (escola, microchip...) vive em
-- `detalhes`; o servidor so aceita as chaves do tipo dela.
-- `responsavel_id` e o encarregado de educacao de uma crianca ou quem
-- acompanha um familiar - a mesma relacao, com nomes diferentes.
-- ---------------------------------------------------------------------------
ALTER TABLE people ADD COLUMN IF NOT EXISTS birth_on        DATE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS phone           TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS email           TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS address         TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS nif             TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS sns             TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS id_doc_tipo     TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS id_doc_numero   TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS id_doc_validade DATE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS emerg_nome      TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS emerg_tel       TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS conta_email     TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS responsavel_id  INTEGER REFERENCES people(id) ON DELETE SET NULL;
ALTER TABLE people ADD COLUMN IF NOT EXISTS detalhes        JSONB NOT NULL DEFAULT '{}'::jsonb;
-- Os dados que a pessoa quer ver no topo da ficha sem abrir os blocos
-- (chaves: phone, email, address, nif, sns, id_doc, emerg).
ALTER TABLE people ADD COLUMN IF NOT EXISTS favoritos       JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Uma conta de acesso pertence a uma pessoa so.
CREATE UNIQUE INDEX IF NOT EXISTS people_conta_email_uidx ON people (conta_email)
  WHERE conta_email IS NOT NULL;
CREATE INDEX IF NOT EXISTS people_responsavel_idx ON people (responsavel_id);

-- ---------------------------------------------------------------------------
-- Tarefas, segunda versao: o que se aprendeu com o TickTick
--
-- Uma tarefa passa a ter lista de verificacao (os passos de um pagamento:
-- transferir, mandar o comprovativo, acertar as contas partilhadas),
-- subtarefas, uma regra de repeticao a serio, lembretes, etiquetas livres,
-- comentarios que servem de registo e o estado «a espera».
--
-- Uma rotina que se conclui deixa uma copia concluida (o historico) e anda
-- para a proxima data. A copia aponta para a rotina por series_id.
--
-- external_id guarda a origem de quem veio de fora (ex.: 'ticktick:<id>'):
-- importar duas vezes nao duplica nada.
-- ---------------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS parent_id    INTEGER REFERENCES tasks(id) ON DELETE CASCADE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS series_id    INTEGER REFERENCES tasks(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat_rule  TEXT;      -- FREQ=MONTHLY;BYMONTHDAY=25 (RFC 5545, sem o prefixo RRULE:)
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat_from  TEXT NOT NULL DEFAULT 'prazo';  -- prazo | conclusao
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat_until DATE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminders    JSONB NOT NULL DEFAULT '[]'::jsonb; -- [{"min":-900}] minutos em relacao ao prazo
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS tags         TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS section      TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sort_order   DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS external_id  TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS tasks_external_idx ON tasks (external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS tasks_parent_idx ON tasks (parent_id);
CREATE INDEX IF NOT EXISTS tasks_series_idx ON tasks (series_id);
CREATE INDEX IF NOT EXISTS tasks_status_idx ON tasks (status, completed_at DESC);
-- status passa a admitir 'a_espera'; prioridade passa a admitir 'media'.

CREATE TABLE IF NOT EXISTS task_items (
  id           SERIAL PRIMARY KEY,
  task_id      INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  done         BOOLEAN NOT NULL DEFAULT FALSE,
  sort         DOUBLE PRECISION NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS task_items_task_idx ON task_items (task_id, sort);
-- Um passo pode ter o seu papel (11 out 2026): na rotina do dossie da
-- contabilidade cada passo e uma fatura, e o passo com documento diz «ja esta
-- no Farol, falta imprimir»; sem documento diz «ainda nao chegou». Numa
-- rotina o papel fica com o mes que se fechou e o passo seguinte nasce vazio.
ALTER TABLE task_items ADD COLUMN IF NOT EXISTS document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS task_comments (
  id         SERIAL PRIMARY KEY,
  task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  author     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  external_id TEXT
);
CREATE INDEX IF NOT EXISTS task_comments_task_idx ON task_comments (task_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS task_comments_external_idx ON task_comments (external_id) WHERE external_id IS NOT NULL;

-- Projetos importados e documentos que vieram de notas tambem sabem de onde vieram.
ALTER TABLE projects  ADD COLUMN IF NOT EXISTS external_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS projects_external_idx ON projects (external_id) WHERE external_id IS NOT NULL;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS note        TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS external_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS documents_external_idx ON documents (external_id) WHERE external_id IS NOT NULL;

-- As rotinas antigas so tinham repeat_every em texto. Passam a regra.
UPDATE tasks SET repeat_rule = CASE repeat_every
    WHEN 'dia' THEN 'FREQ=DAILY' WHEN 'semana' THEN 'FREQ=WEEKLY'
    WHEN 'mes' THEN 'FREQ=MONTHLY' WHEN 'ano' THEN 'FREQ=YEARLY' END
 WHERE repeat_rule IS NULL AND repeat_every IN ('dia','semana','mes','ano');

-- ---------------------------------------------------------------------------
-- Tipos de linha: nem tudo o que esta na lista e uma tarefa
--
-- Havia tres coisas diferentes a viver na mesma lista e a pesar o mesmo:
--   tarefa   - pede uma acao nossa e tem ciclo de vida (por iniciar, em
--              execucao, concluida);
--   lembrete - so precisa de aparecer no dia certo (aniversarios, validades,
--              debitos que ja acontecem sozinhos). Nao se atrasa nem conta
--              para o que ha por fazer;
--   nota     - e memoria, nao trabalho (dados de uma empresa, atas, listas de
--              restaurantes). Em vez de prazo tem, quando faz sentido, uma
--              data de revisao - a mesma coluna due_on, lida de outra maneira.
-- ---------------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'tarefa';
CREATE INDEX IF NOT EXISTS tasks_tipo_idx ON tasks (tipo) WHERE tipo <> 'tarefa';

-- ---------------------------------------------------------------------------
-- Pagamentos: a tarefa que mexe em dinheiro
--
-- Um pagamento e uma tarefa com mais tres perguntas - quanto, a quem e com que
-- referencia - e com uma prova no fim: o comprovativo de quem pagou e o recibo
-- de quem recebeu. Pode ser pontual ou rotina (a renda, as mensalidades), pode
-- nascer de um documento que chega a caixa de entrada, e quando fica pago
-- escreve-se uma vez so: a despesa sai dali.
-- ---------------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS amount         NUMERIC(10,2);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS payee          TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS payment_ref    TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS paid_on        DATE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS paid_amount    NUMERIC(10,2);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS expense_id     INTEGER REFERENCES expenses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS tasks_pagamentos_idx ON tasks (due_on) WHERE tipo = 'pagamento';

-- Um papel nao e uma pasta: a mesma tarefa pode levar a fatura, o comprovativo
-- e o recibo, e so quem os ve sabe qual e qual.
ALTER TABLE task_documents ADD COLUMN IF NOT EXISTS papel TEXT NOT NULL DEFAULT 'anexo';
-- papel: 'anexo' | 'fatura' | 'comprovativo' | 'recibo'

-- ---------------------------------------------------------------------------
-- O valor por omissao de origin passa a 'real'
--
-- Um ALTER TABLE ... ADD COLUMN IF NOT EXISTS nao mexe numa coluna que ja
-- existe: as colunas criadas antes continuavam a nascer com 'qualidade', uma
-- palavra que aqui ja nao quer dizer nada. Isto corrige-as na base que esta
-- no ar. Nao apaga nem reescreve uma unica linha.
-- ---------------------------------------------------------------------------
DO $$
DECLARE t record;
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'origin_por_omissao_real') THEN
    RETURN;
  END IF;

  FOR t IN
    SELECT table_name AS nome
      FROM information_schema.columns
     WHERE table_schema = 'public' AND column_name = 'origin'
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN origin SET DEFAULT %L', t.nome, 'real');
  END LOOP;

  DELETE FROM settings WHERE key = 'env_nota';

  INSERT INTO settings (key, value)
  VALUES ('origin_por_omissao_real', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] origin passa a nascer real.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel mudar o valor por omissao de origin: %', SQLERRM;
END $$;


-- ---------------------------------------------------------------------------
-- 15. PROGRAMAS — tres niveis: programa > projeto > tarefa
-- ---------------------------------------------------------------------------
-- Um lancamento de marca nao e uma tarefa grande nem uma area: e um conjunto
-- de projetos com fim. Faltava o nivel de cima, e sem ele tres projetos irmaos
-- nao sabiam que eram a mesma coisa.
--
-- Nao ha tabela nova: um programa e uma linha de projects com tipo='programa'.
-- As regras (um programa nao tem pai; um projeto so pende de um programa; uma
-- tarefa nunca pende de um programa) vivem no servidor, porque sao elas que
-- garantem que os niveis sao exactamente tres e que nao ha ciclos possiveis.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS tipo      TEXT NOT NULL DEFAULT 'projeto';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS projects_parent_idx ON projects (parent_id);


-- ---------------------------------------------------------------------------
-- 16. UMA DESPESA TAMBEM TEM PAPEL
-- ---------------------------------------------------------------------------
-- Um comprovativo que a caixa cataloga como despesa desaparecia dos
-- Documentos: o ficheiro ficava guardado, mas so a linha do dinheiro o
-- mostrava, e quem o fosse procurar pelo nome nao o encontrava em lado nenhum.
-- A despesa passa a ter o seu documento, ligado ao mesmo ficheiro.
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL;

DO $$
DECLARE r record; novo integer;
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'despesas_com_papel') THEN
    RETURN;
  END IF;

  -- Ja havia um documento do mesmo ficheiro: liga-se, nao se cria outro.
  UPDATE expenses e
     SET document_id = (
       SELECT d.target_id FROM inbox_links l
         JOIN inbox_links d ON d.inbox_id = l.inbox_id AND d.target_type = 'documento'
        WHERE l.target_type = 'despesa' AND l.target_id = e.id
        ORDER BY d.target_id LIMIT 1)
   WHERE e.document_id IS NULL;

  -- As que so tinham a linha do dinheiro ganham o papel, com o que se sabe.
  FOR r IN
    SELECT e.id AS despesa, l.inbox_id, e.description, e.merchant,
           e.context_id, e.person_id, e.spent_on
      FROM expenses e
      JOIN inbox_links l ON l.target_type = 'despesa' AND l.target_id = e.id
      JOIN inbox_items i ON i.id = l.inbox_id AND i.file_path IS NOT NULL
     WHERE e.document_id IS NULL
  LOOP
    INSERT INTO documents (name, entity, kind, context_id, person_id, issued_on,
                           origin, aprovado, sort)
    VALUES (r.description, r.merchant, 'comprovativo', r.context_id, r.person_id,
            r.spent_on, 'real', TRUE, 0)
    RETURNING id INTO novo;

    INSERT INTO inbox_links (inbox_id, target_type, target_id)
    VALUES (r.inbox_id, 'documento', novo) ON CONFLICT DO NOTHING;

    UPDATE expenses SET document_id = novo WHERE id = r.despesa;
  END LOOP;

  INSERT INTO settings (key, value) VALUES ('despesas_com_papel', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] despesas antigas passaram a ter papel nos Documentos.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel dar papel as despesas: %', SQLERRM;
END $$;


-- ---------------------------------------------------------------------------
-- EVENTOS DE UMA AREA
--
-- Um evento passa a poder pertencer a uma area: e o que a area tem marcado no
-- calendario (uma vistoria, uma reuniao, uma entrega). Aparece no widget da
-- area, no Hoje e na Agenda, como qualquer outro evento.
--
-- O calendario «areas» existe para eles terem onde cair: a coluna calendar e
-- obrigatoria e aponta para calendars(code).
-- ---------------------------------------------------------------------------
ALTER TABLE events ADD COLUMN IF NOT EXISTS context_id INTEGER REFERENCES contexts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS events_context_idx ON events (context_id);

INSERT INTO calendars (code, name, color, sort)
VALUES ('areas', 'Áreas', 'var(--c2)', 50)
ON CONFLICT (code) DO NOTHING;


-- ---------------------------------------------------------------------------
-- ANEXOS DE OUTRAS COISAS ALEM DAS TAREFAS
--
-- Uma tarefa ja podia ter documentos agarrados (task_documents). Um evento e
-- uma despesa tambem precisam: a convocatoria da reuniao, o talao da compra.
-- A mesma ideia, uma tabela so, com o tipo a dizer de quem e a ligacao.
--
-- O documento continua a viver no arquivo: isto e so a ligacao.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS item_documents (
  tipo        TEXT    NOT NULL,
  item_id     INTEGER NOT NULL,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  papel       TEXT    NOT NULL DEFAULT 'anexo',
  PRIMARY KEY (tipo, item_id, document_id)
);
CREATE INDEX IF NOT EXISTS item_documents_doc_idx ON item_documents (document_id);


-- ---------------------------------------------------------------------------
-- PAGAMENTOS QUE NASCEM DA CAIXA: APROVADOS E COM A SUA FATURA
--
-- Um pagamento lido de um ficheiro entrava logo nas Tarefas, sem passar por
-- «Por aprovar», e sem o papel agarrado: a fatura da MEO (26 set) ficou nas
-- Tarefas e ninguem sabia de onde tinha vindo. Passa a ser como os documentos
-- e as despesas: nasce por aprovar (aprovado = FALSE) e nao aparece nos ecras
-- ate alguem o aprovar. O que ja existia conta como aprovado.
-- ---------------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS aprovado BOOLEAN NOT NULL DEFAULT TRUE;

-- Os pagamentos que ja nasceram de um ficheiro ganham o documento dele como
-- fatura. Se a triagem ja tinha criado um documento do mesmo ficheiro, liga-se
-- esse; se nao, cria-se um com o que o pagamento sabe.
DO $$
DECLARE r record; doc integer;
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'pagamentos_com_fatura') THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT t.id AS tarefa, l.inbox_id, t.title, t.payee, t.context_id, t.owner_id,
           t.project_id, i.captured_at
      FROM tasks t
      JOIN inbox_links l ON l.target_type = 'pagamento' AND l.target_id = t.id
      JOIN inbox_items i ON i.id = l.inbox_id AND i.file_path IS NOT NULL
  LOOP
    SELECT d.target_id INTO doc
      FROM inbox_links d
     WHERE d.inbox_id = r.inbox_id AND d.target_type = 'documento'
     ORDER BY d.target_id LIMIT 1;

    IF doc IS NULL THEN
      INSERT INTO documents (name, entity, kind, context_id, person_id, project_id,
                             issued_on, origin, aprovado, sort)
      VALUES (r.title, r.payee, 'fatura', r.context_id, r.owner_id, r.project_id,
              r.captured_at::date, 'real', TRUE, 0)
      RETURNING id INTO doc;

      INSERT INTO inbox_links (inbox_id, target_type, target_id)
      VALUES (r.inbox_id, 'documento', doc) ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO task_documents (task_id, document_id, papel)
    VALUES (r.tarefa, doc, 'fatura')
    ON CONFLICT (task_id, document_id) DO UPDATE SET papel = 'fatura';
  END LOOP;

  INSERT INTO settings (key, value) VALUES ('pagamentos_com_fatura', now()::text)
  ON CONFLICT (key) DO NOTHING;

  RAISE NOTICE '[farol] pagamentos vindos da caixa passaram a ter a fatura agarrada.';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel agarrar as faturas aos pagamentos: %', SQLERRM;
END $$;


-- ---------------------------------------------------------------------------
-- O QUE NASCEU DE UM FICHEIRO E O QUE SO LHE FOI ASSOCIADO
--
-- Apagar um ficheiro da caixa apaga tudo o que nasceu dele (tarefa, pagamento,
-- despesa, documento, evento). Mas ha ligacoes a coisas que ja existiam: um
-- ficheiro pendurado num documento do TickTick, ou a fatura deste mes juntada ao
-- pagamento recorrente que ja la estava. Essas nao se apagam - solta-se so a
-- ligacao. criado = TRUE quer dizer «nasceu deste ficheiro».
-- ---------------------------------------------------------------------------
ALTER TABLE inbox_links ADD COLUMN IF NOT EXISTS criado BOOLEAN NOT NULL DEFAULT TRUE;

-- Os ficheiros pendurados em documentos que ja existiam entraram pela rota do
-- «+ Ficheiro»: nascem catalogados e aprovados no mesmo instante, sem leitura.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'inbox_links_criado') THEN
    RETURN;
  END IF;
  UPDATE inbox_links l
     SET criado = FALSE
    FROM inbox_items i
   WHERE i.id = l.inbox_id
     AND l.target_type = 'documento'
     AND i.ai_status = 'nenhum'
     AND i.resolved_at IS NOT NULL
     AND abs(extract(epoch FROM i.resolved_at - i.captured_at)) < 5;
  INSERT INTO settings (key, value) VALUES ('inbox_links_criado', now()::text)
  ON CONFLICT (key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel marcar as ligacoes antigas: %', SQLERRM;
END $$;


-- ---------------------------------------------------------------------------
-- QUEM PAGA: A PESSOA DO FICHEIRO
--
-- A pessoa escolhida no cartao da caixa ia so para «por causa de quem» do
-- pagamento; «Quem paga» ficava vazio (a avenca da contabilidade de agosto,
-- 26 set). Os pagamentos e tarefas que nasceram de um ficheiro com pessoa, e
-- que ainda nao tem quem pague, passam a te-la - se ela puder ter tarefas.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'quem_paga_da_caixa') THEN
    RETURN;
  END IF;
  UPDATE tasks t
     SET owner_id = i.person_id
    FROM inbox_links l
    JOIN inbox_items i ON i.id = l.inbox_id
    JOIN people p ON p.id = i.person_id AND p.can_own_tasks
   WHERE l.target_id = t.id
     AND l.target_type IN ('pagamento', 'tarefa')
     AND l.criado
     AND t.owner_id IS NULL;
  INSERT INTO settings (key, value) VALUES ('quem_paga_da_caixa', now()::text)
  ON CONFLICT (key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel preencher quem paga: %', SQLERRM;
END $$;


-- ---------------------------------------------------------------------------
-- TROCAR O PAGAMENTO A QUE UMA FATURA FOI JUNTADA
--
-- Quando a fatura se junta a um pagamento que ja existia, o pagamento fica com o
-- valor, a referencia e o prazo dela. Para poder trocar de pagamento (ou criar
-- um novo) sem estragar o antigo, a ligacao guarda o que a fatura trouxe
-- (dados) e como o pagamento estava antes (antes).
-- ---------------------------------------------------------------------------
ALTER TABLE inbox_links ADD COLUMN IF NOT EXISTS dados JSONB;
ALTER TABLE inbox_links ADD COLUMN IF NOT EXISTS antes JSONB;

-- ---------------------------------------------------------------------------
-- A cor de uma area (27 set)
--
-- Escolhida no ecra das Areas. Pinta o fundo dos cartoes do Hoje que sao dela,
-- para se ver de relance de onde vem cada coisa. Uma sub-area sem cor usa a
-- da area de cima. NULL e sem cor.
-- ---------------------------------------------------------------------------
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS color TEXT;

-- ---------------------------------------------------------------------------
-- Um pagamento que junta faturas de outros (27 set)
--
-- As contas da casa arrendada (EDP, Vodafone, SMAS) sao pagas ao senhorio,
-- todas juntas, numa transferencia por mes. A fatura de cada uma nao e um
-- pagamento proprio: e um papel do pagamento ao senhorio. junta_faturas diz
-- de quem sao as faturas que la caem («EDP, Vodafone, SMAS»); a caixa de
-- entrada junta-as sozinha, e o valor do pagamento e a soma delas.
--
-- task_documents.valor e quanto aquela fatura pesa naquele pagamento. Ao
-- pagar, cada fatura da uma despesa em nome de quem a emitiu - as Despesas
-- continuam a mostrar a luz, a internet e a agua, e nao «senhorio».
-- ---------------------------------------------------------------------------
ALTER TABLE tasks          ADD COLUMN IF NOT EXISTS junta_faturas TEXT;
ALTER TABLE task_documents ADD COLUMN IF NOT EXISTS valor NUMERIC(10,2);

-- ---------------------------------------------------------------------------
-- Enviar os papeis de um pagamento a quem se paga (27 set)
--
-- Um destinatario e a quem se manda o email de um pagamento: o senhorio, o
-- British, o contabilista. Configura-se na Administracao. «termos» diz de que
-- pagamentos e (pelo nome de quem recebe ou pelo titulo); um pagamento pode
-- tambem apontar para um destinatario a mao. «quando»: manual (so ao
-- carregar em Enviar), rever (fica a espera de o reveres) ou auto (sai
-- sozinho quando o comprovativo e aprovado).
--
-- O email sai sempre da conta do Gmail ligada na Administracao; o acesso
-- (so para enviar) guarda-se cifrado em settings, na chave 'gmail'.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS destinatarios (
  id                  SERIAL PRIMARY KEY,
  nome                TEXT NOT NULL,
  email               TEXT NOT NULL,
  cc                  TEXT,
  termos              TEXT,
  quando              TEXT NOT NULL DEFAULT 'manual',
  assunto             TEXT,
  texto               TEXT,
  anexar_faturas      BOOLEAN NOT NULL DEFAULT TRUE,
  anexar_comprovativo BOOLEAN NOT NULL DEFAULT TRUE,
  ativo               BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS destinatario_id INTEGER REFERENCES destinatarios(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS email_envios (
  id              SERIAL PRIMARY KEY,
  task_id         INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  destinatario_id INTEGER REFERENCES destinatarios(id) ON DELETE SET NULL,
  estado          TEXT NOT NULL,              -- enviado | erro
  automatico      BOOLEAN NOT NULL DEFAULT FALSE,
  de              TEXT,
  para            TEXT,
  cc              TEXT,
  assunto         TEXT,
  corpo           TEXT,
  anexos          JSONB NOT NULL DEFAULT '[]'::jsonb,
  gmail_id        TEXT,
  erro            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_envios_task_idx ON email_envios (task_id);

-- ---------------------------------------------------------------------------
-- Splitwise: a despesa que se divide com alguem
--
-- Um pagamento ja escreve a despesa nas Financas. Quando o dinheiro e de dois
-- (a renda, as contas da casa, a escola dos miudos), a mesma despesa tem de
-- ir tambem para o Splitwise, no grupo certo - senao ha que a copiar a mao, e
-- e ai que se perde.
--
-- Os grupos nao se inventam aqui: leem-se da API do Splitwise e guardam-se
-- como estao, com os membros, para se poder escolher a divisao sem voltar la.
-- `ativo` e o que fica disponivel para escolher num pagamento; `omissao` e o
-- que vem proposto.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS splitwise_grupos (
  id       BIGINT PRIMARY KEY,          -- o id do grupo no Splitwise
  nome     TEXT NOT NULL,
  moeda    TEXT,
  membros  JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{id, nome, email}]
  ativo    BOOLEAN NOT NULL DEFAULT FALSE,
  omissao  BOOLEAN NOT NULL DEFAULT FALSE,
  lido_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- O grupo proposto para este pagamento (ou para a rotina de onde ele vem).
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS splitwise_grupo BIGINT;
-- A despesa que ficou criada la, para nao se lancar a mesma coisa duas vezes.
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS splitwise_id BIGINT;
CREATE INDEX IF NOT EXISTS expenses_splitwise_idx ON expenses (splitwise_id) WHERE splitwise_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- CALENDÁRIO GOOGLE, UMA LIGAÇÃO POR PESSOA
--
-- O Gmail do Farol é um só (a conta que envia os emails dos pagamentos). Isto
-- é outra coisa: cada pessoa da casa liga a SUA conta Google e traz o seu
-- calendário para a Agenda. Quem liga autoriza na própria conta e pode
-- desligar quando quiser; o que fica guardado é o acesso cifrado, nunca a
-- palavra-passe.
--
-- Os eventos que vêm do Google entram na tabela `events` com `origin` =
-- 'google': as rotas de corrigir e apagar só mexem no que tem origin 'real',
-- por isso um evento do Google não se edita aqui — corrige-se no Google e a
-- leitura seguinte traz a correcção.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS google_contas (
  person_id  INTEGER PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  escopos    TEXT,
  token      TEXT NOT NULL,                 -- o acesso, cifrado
  calendario TEXT NOT NULL DEFAULT 'primary',
  ligado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  lido_em    TIMESTAMPTZ,
  erro       TEXT
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS google_id     TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS google_pessoa INTEGER REFERENCES people(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS events_google_uidx
  ON events (google_pessoa, google_id) WHERE google_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS events_google_pessoa_idx ON events (google_pessoa);

-- ---------------------------------------------------------------------------
-- EVENTOS COM TUDO O QUE E PRECISO PARA LA ESTAR (28 set)
--
-- Um evento era um dia, uma hora e uma nota. Para marcar uma consulta ou uma
-- reuniao faltava o resto: quanto tempo leva (e a que horas se esta livre),
-- onde e, quem vai, e quando e que a app deve lembrar. Quem vai ja tinha
-- tabela (event_people); o resto sao colunas.
--
--   duration_min  quanto dura, em minutos. NULL num evento de dia inteiro
--                 (at IS NULL) ou quando nao se sabe.
--   ends_on       o ultimo dia, num evento que atravessa varios (uma viagem,
--                 um campo de ferias). NULL = acaba no proprio dia.
--   location      onde: uma morada, um sitio, ou o link da videochamada.
--   remind_min    quantos minutos antes o evento entra no Hoje, em «Precisa
--                 de ti». Num evento de dia inteiro conta a partir das 9h.
--                 NULL = sem lembrete.
--   tentative     ainda por confirmar (a hora pode mudar, falta a resposta).
-- ---------------------------------------------------------------------------
ALTER TABLE events ADD COLUMN IF NOT EXISTS duration_min INTEGER;
ALTER TABLE events ADD COLUMN IF NOT EXISTS ends_on      DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS location     TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS remind_min   INTEGER;
ALTER TABLE events ADD COLUMN IF NOT EXISTS tentative    BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- ONDE E QUANTO TEMPO, TAMBEM NUMA TAREFA (28 set)
--
-- A janela de criar passou a ser a mesma para tarefa, pagamento, lembrete,
-- nota e evento. O evento ja sabia onde e e quanto dura; uma tarefa com
-- deslocacao - levar o carro a inspecao, ir ao notario - precisa do mesmo.
-- Quem vai (task_subjects) e os papeis (task_documents) ja tinham tabela, e o
-- lembrete ja vivia na coluna `reminders`.
--
--   location      onde: uma morada, um sitio, ou o link da videochamada.
--   duration_min  quanto tempo leva, em minutos. NULL = nao se sabe.
-- ---------------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS location     TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS duration_min INTEGER;

-- ---------------------------------------------------------------------------
-- MAIS DO QUE UMA CAIXA DE CORREIO (1 out)
--
-- Ate agora o Farol enviava sempre pela mesma conta. Mas o correio da casa e
-- o correio de uma empresa nao se misturam: o que e da Cupula Arejada tem de
-- sair da caixa da loja, e o que e da familia da caixa pessoal. Quem decide e
-- o destinatario: cada um diz por que caixa sai, e um pagamento sem caixa
-- decidida nao e enviado - o Farol pede que se escolha, em vez de mandar pela
-- conta errada e so se dar por isso do outro lado.
--
-- O acesso de cada caixa vai cifrado na coluna `token`, com a chave tirada do
-- SESSION_SECRET, como ja ia o da conta unica. Uma caixa sem token e uma
-- caixa que ainda esta por ligar a Google.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gmail_caixas (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,
  nome       TEXT,                       -- o nome que aparece em «De:»
  token      TEXT,                       -- o acesso, cifrado; NULL = por ligar
  ligado_em  TIMESTAMPTZ,
  erro       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Por que caixa sai o email deste destinatario.
ALTER TABLE destinatarios ADD COLUMN IF NOT EXISTS caixa_id INTEGER
  REFERENCES gmail_caixas(id) ON DELETE SET NULL;

-- E por qual saiu, de facto, cada email que ja foi.
ALTER TABLE email_envios ADD COLUMN IF NOT EXISTS caixa_id INTEGER
  REFERENCES gmail_caixas(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- A AGENDA NOVA (4 out)
--
-- Tres coisas que a Agenda passou a saber:
--
-- 1. Mais do que o calendario principal de cada conta Google. Cada pessoa
--    escolhe que outros calendarios dela entram e como: completos, ou so como
--    «Ocupado» (o do trabalho: ve-se que a hora esta tomada, nao o que e).
-- 2. Um evento do Google traz a hora de fim e o local, como os do Farol.
-- 3. O Farol escreve no Google. Um evento marcado no Farol pode ter uma copia
--    no calendario Google de cada pessoa que vai; a copia e do Farol (corrigir
--    ou apagar aqui corrige ou apaga la), e a leitura seguinte reconhece-a e
--    nao a traz de volta como um evento a mais.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS google_calendarios (
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  cal_id    TEXT NOT NULL,
  nome      TEXT,
  modo      TEXT NOT NULL DEFAULT 'completo',   -- completo | ocupado | fora
  PRIMARY KEY (person_id, cal_id)
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS ocupado    BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS google_cal TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS no_google  BOOLEAN NOT NULL DEFAULT FALSE;
-- Eventos que se repetem todos os anos no mesmo dia (16 out 2026): os
-- aniversarios de quem nao e da casa. Guarda-se uma linha so; a Agenda
-- recebe uma copia por ano.
ALTER TABLE events ADD COLUMN IF NOT EXISTS repete TEXT;

CREATE TABLE IF NOT EXISTS event_google (
  event_id  INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  google_id TEXT NOT NULL,
  PRIMARY KEY (event_id, person_id)
);
CREATE INDEX IF NOT EXISTS event_google_gid_idx ON event_google (person_id, google_id);

-- Pessoas: circulo e cuidados ajustaveis a mao (24 out 2026). NULL = o que
-- vem do tipo da pessoa (adulto/crianca/animal -> agregado; familiar ->
-- familia alargada; familiar sem tarefas -> cuidados). Preferencias: gostos,
-- tamanhos, ideias de presentes - texto livre.
ALTER TABLE people ADD COLUMN IF NOT EXISTS circulo      TEXT;
ALTER TABLE people ADD COLUMN IF NOT EXISTS cuidados     BOOLEAN;
ALTER TABLE people ADD COLUMN IF NOT EXISTS preferencias TEXT;

-- Arquivar um documento (26 out 2026): um papel substituido (a certidao
-- permanente antiga quando chega a nova) deixa de pedir atencao e sai da lista
-- habitual, mas nao se apaga - fica a um filtro de distancia e volta com
-- «Reativar». NULL quer dizer ativo.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- A descricao da tarefa no email (1 nov 2026): o envio do SAF-T a
-- contabilidade leva na descricao o resumo do ficheiro (numero de faturas,
-- totais), e e isso que o contabilista quer ler. Por destinatario, porque a
-- outros a nota da tarefa nao interessa - ou e so para nos.
ALTER TABLE destinatarios ADD COLUMN IF NOT EXISTS incluir_descricao BOOLEAN NOT NULL DEFAULT FALSE;

-- Dias nao uteis (1 nov 2026): um feriado e um evento que a Agenda pinta de
-- cinzento, como os sabados e domingos. Marca-se no proprio evento; os que
-- se repetem todos os anos levam a marca para cada ano.
ALTER TABLE events ADD COLUMN IF NOT EXISTS nao_util BOOLEAN NOT NULL DEFAULT FALSE;

-- Dados da empresa (1 nov 2026): firma, NIPC, moradas, CAE... de uma
-- sub-area do Profissional, para ter a mao sem abrir papeis. Uma lista de
-- seccoes, cada uma com linhas etiqueta/valor. Escreve-se no proprio ecra.
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS dados JSONB;

-- O dossie da contabilidade (18 nov 2026): cada papel que entra numa area
-- marcada para a contabilidade (a empresa) fica «por imprimir»; depois passa a
-- «impresso» e a «entregue», com a data de cada passo. NULL quer dizer fora do
-- dossie. Substitui a tarefa de entrega feita a mao, passo a passo.
ALTER TABLE contexts  ADD COLUMN IF NOT EXISTS contabilidade      BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS contab_estado      TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS contab_impresso_em DATE;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS contab_entregue_em DATE;

-- A empresa (a sub-area 9 do Profissional) fica marcada uma vez; desmarcar
-- depois na base de dados nao volta a ser desfeito.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE key = 'contabilidade_marcada') THEN
    UPDATE contexts SET contabilidade = TRUE WHERE id = 9;
    INSERT INTO settings (key, value) VALUES ('contabilidade_marcada', now()::text)
    ON CONFLICT (key) DO NOTHING;
  END IF;
END $$;

-- Quem poe o papel no dossie e a base de dados: ao nascer ou ao mudar de area.
-- Se sair da area ainda por imprimir, sai tambem do dossie.
-- 20 nov 2026: so as faturas (fatura, fatura-recibo, recibo, nota de credito)
-- vao para o dossie; um papel que so depois ganha o tipo de fatura entra nessa
-- altura, e um que deixa de ser fatura ainda por imprimir sai.
CREATE OR REPLACE FUNCTION documento_para_contabilidade() RETURNS trigger AS $$
DECLARE
  conta BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.context_id IS NOT DISTINCT FROM NEW.context_id
     AND OLD.kind IS NOT DISTINCT FROM NEW.kind THEN
    RETURN NEW;
  END IF;
  conta := NEW.context_id IS NOT NULL
     AND lower(COALESCE(NEW.kind, '')) ~ '(fatura|recibo|nota de cr)'
     AND EXISTS (SELECT 1 FROM contexts WHERE id = NEW.context_id AND contabilidade);
  IF conta THEN
    IF NEW.contab_estado IS NULL THEN NEW.contab_estado := 'imprimir'; END IF;
  ELSIF NEW.contab_estado = 'imprimir' THEN
    NEW.contab_estado := NULL;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS documento_para_contabilidade ON documents;
CREATE TRIGGER documento_para_contabilidade
  BEFORE INSERT OR UPDATE OF context_id, kind ON documents
  FOR EACH ROW EXECUTE FUNCTION documento_para_contabilidade();

-- ---------------------------------------------------------------------------
-- Stock de emergencia (19 nov 2026)
--
-- Casa > Emergencia: o que a casa tem guardado para aguentar 72 horas sem
-- ajuda (recomendacao da UE e da ANEPC). Cada artigo tem uma meta - por
-- pessoa (a agua, a comida) ou fixa (o radio, o estojo) - o que ha, a
-- validade mais proxima e onde esta (despensa, mochila, entrada). O numero de
-- pessoas e o plano da familia vivem em settings ('emergencia').
--
-- A lista recomendada nao entra aqui: entra pela app, no botao de comecar.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emergencia_itens (
  id          SERIAL PRIMARY KEY,
  categoria   TEXT NOT NULL,
  nome        TEXT NOT NULL,
  unidade     TEXT,
  por_pessoa  NUMERIC,                     -- quanto por pessoa para os 3 dias; NULL = quantidade fixa
  quantidade  NUMERIC NOT NULL DEFAULT 1,  -- a meta fixa, quando por_pessoa e NULL
  tenho       NUMERIC NOT NULL DEFAULT 0,
  validade    DATE,
  onde        TEXT,
  loja        TEXT,
  nota        TEXT,
  opcional    BOOLEAN NOT NULL DEFAULT FALSE,
  sort        INT NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A tarefa de compra: cada passo e um artigo. Riscar o passo soma ao stock;
-- tirar o risco desfaz. A ligacao e pelo texto do passo, porque gravar a
-- tarefa inteira apaga e volta a escrever os passos (os ids mudam).
CREATE TABLE IF NOT EXISTS emergencia_compras (
  id        SERIAL PRIMARY KEY,
  task_id   INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  titulo    TEXT NOT NULL,
  item_id   INTEGER NOT NULL REFERENCES emergencia_itens(id) ON DELETE CASCADE,
  qtd       NUMERIC NOT NULL,
  aplicado  BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS emergencia_compras_task ON emergencia_compras (task_id);

CREATE OR REPLACE FUNCTION emergencia_passo() RETURNS trigger AS $$
DECLARE c RECORD;
BEGIN
  FOR c IN SELECT * FROM emergencia_compras WHERE task_id = NEW.task_id AND titulo = NEW.title LOOP
    IF NEW.done AND NOT c.aplicado THEN
      UPDATE emergencia_itens SET tenho = tenho + c.qtd, updated_at = now() WHERE id = c.item_id;
      UPDATE emergencia_compras SET aplicado = TRUE WHERE id = c.id;
    ELSIF NOT NEW.done AND c.aplicado THEN
      UPDATE emergencia_itens SET tenho = GREATEST(0, tenho - c.qtd), updated_at = now() WHERE id = c.item_id;
      UPDATE emergencia_compras SET aplicado = FALSE WHERE id = c.id;
    END IF;
  END LOOP;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS emergencia_passo ON task_items;
CREATE TRIGGER emergencia_passo
  AFTER INSERT OR UPDATE OF done ON task_items
  FOR EACH ROW EXECUTE FUNCTION emergencia_passo();

-- Lotes do stock de emergencia (19 nov 2026): cada produto com a sua
-- quantidade e a sua validade (o milho de 2028 e o de 2029 sao o mesmo
-- artigo). O «tenho» e a validade do artigo passam a ser calculados: a soma
-- dos lotes e a validade mais proxima dos que tem quantidade.
CREATE TABLE IF NOT EXISTS emergencia_lotes (
  id         SERIAL PRIMARY KEY,
  item_id    INTEGER NOT NULL REFERENCES emergencia_itens(id) ON DELETE CASCADE,
  descricao  TEXT,
  qtd        NUMERIC NOT NULL DEFAULT 0,
  validade   DATE,
  compra_id  INTEGER REFERENCES emergencia_compras(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS emergencia_lotes_item ON emergencia_lotes (item_id);

-- O que ja havia sem lotes passa a um lote, uma vez.
INSERT INTO emergencia_lotes (item_id, descricao, qtd, validade)
SELECT i.id, NULL, i.tenho, i.validade FROM emergencia_itens i
 WHERE i.tenho > 0 AND NOT EXISTS (SELECT 1 FROM emergencia_lotes l WHERE l.item_id = i.id);

CREATE OR REPLACE FUNCTION emergencia_sync(p_item INTEGER) RETURNS void AS $$
BEGIN
  UPDATE emergencia_itens SET
    tenho = COALESCE((SELECT sum(qtd) FROM emergencia_lotes WHERE item_id = p_item), 0),
    validade = (SELECT min(validade) FROM emergencia_lotes WHERE item_id = p_item AND qtd > 0),
    updated_at = now()
  WHERE id = p_item;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION emergencia_lote_mudou() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM emergencia_sync(OLD.item_id); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM emergencia_sync(NEW.item_id); END IF;
  RETURN NULL;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS emergencia_lote_mudou ON emergencia_lotes;
CREATE TRIGGER emergencia_lote_mudou
  AFTER INSERT OR UPDATE OR DELETE ON emergencia_lotes
  FOR EACH ROW EXECUTE FUNCTION emergencia_lote_mudou();

-- Riscar um passo da tarefa de compra cria um lote; tirar o risco apaga-o.
CREATE OR REPLACE FUNCTION emergencia_passo() RETURNS trigger AS $$
DECLARE c RECORD;
BEGIN
  FOR c IN SELECT * FROM emergencia_compras WHERE task_id = NEW.task_id AND titulo = NEW.title LOOP
    IF NEW.done AND NOT c.aplicado THEN
      INSERT INTO emergencia_lotes (item_id, descricao, qtd, compra_id) VALUES (c.item_id, 'Compra', c.qtd, c.id);
      UPDATE emergencia_compras SET aplicado = TRUE WHERE id = c.id;
    ELSIF NOT NEW.done AND c.aplicado THEN
      DELETE FROM emergencia_lotes WHERE compra_id = c.id;
      UPDATE emergencia_compras SET aplicado = FALSE WHERE id = c.id;
    END IF;
  END LOOP;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- Presentes (23 nov 2026). Substitui a app Gift List do Mac.
-- Uma ocasiao (o Natal de cada ano, um aniversario, outra), as pessoas a quem
-- se oferece (podem ser pessoas do Farol ou so um nome: amigos, filhos dos
-- amigos) e cada presente com o seu estado. Um presente sem ocasiao e uma
-- ideia na lista de desejos da pessoa. Cada ocasiao fica guardada: nao ha
-- arquivo nem «reset».
CREATE TABLE IF NOT EXISTS presentes_ocasioes (
  id         SERIAL PRIMARY KEY,
  nome       TEXT NOT NULL,
  tipo       TEXT NOT NULL DEFAULT 'outra',      -- natal | aniversario | outra
  data       DATE,
  orcamento  NUMERIC(12,2),
  arquivada  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS presentes_destinatarios (
  id         SERIAL PRIMARY KEY,
  nome       TEXT NOT NULL,
  person_id  INTEGER REFERENCES people(id) ON DELETE SET NULL,
  grupo      TEXT,
  gostos     TEXT,
  tamanhos   TEXT,
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS presentes_dest_pessoa ON presentes_destinatarios (person_id) WHERE person_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS presentes (
  id              SERIAL PRIMARY KEY,
  ocasiao_id      INTEGER REFERENCES presentes_ocasioes(id) ON DELETE CASCADE,
  destinatario_id INTEGER NOT NULL REFERENCES presentes_destinatarios(id) ON DELETE CASCADE,
  titulo          TEXT NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'ideia',  -- ideia | comprado | feito | enviado | chegou | embrulhado | entregue
  tipo            TEXT NOT NULL DEFAULT 'presente', -- presente | lembranca
  preco           NUMERIC(12,2),
  de_quem         TEXT,
  loja            TEXT,
  tamanho         TEXT,
  transportadora  TEXT,
  seguimento      TEXT,
  chega_ate       DATE,
  guardado        TEXT,
  notas           TEXT,
  movimento_id    INTEGER,                         -- fin_movimentos.id (a compra no banco)
  task_id         INTEGER,                         -- a tarefa de embrulhar, quando existe
  estados         JSONB NOT NULL DEFAULT '{}'::jsonb, -- {"comprado":"2026-11-14", ...}
  sort            INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS presentes_ocasiao ON presentes (ocasiao_id);
CREATE INDEX IF NOT EXISTS presentes_dest ON presentes (destinatario_id);
CREATE TABLE IF NOT EXISTS presentes_orcamentos (
  ocasiao_id      INTEGER NOT NULL REFERENCES presentes_ocasioes(id) ON DELETE CASCADE,
  destinatario_id INTEGER NOT NULL REFERENCES presentes_destinatarios(id) ON DELETE CASCADE,
  valor           NUMERIC(12,2) NOT NULL,
  PRIMARY KEY (ocasiao_id, destinatario_id)
);
-- A quem NAO se oferece numa ocasiao (14 dez 2026). Quem esta aqui sai do
-- «Sem presente» e do orcamento por pessoa dessa ocasiao; nas outras continua.
CREATE TABLE IF NOT EXISTS presentes_fora (
  ocasiao_id      INTEGER NOT NULL REFERENCES presentes_ocasioes(id) ON DELETE CASCADE,
  destinatario_id INTEGER NOT NULL REFERENCES presentes_destinatarios(id) ON DELETE CASCADE,
  PRIMARY KEY (ocasiao_id, destinatario_id)
);

-- Riscar um passo da tarefa de embrulhar passa o presente a «embrulhado»;
-- tirar o risco volta a «chegou». O passo chama-se «<pessoa> — <presente>».
CREATE OR REPLACE FUNCTION presentes_passo() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.done IS NOT DISTINCT FROM OLD.done THEN RETURN NEW; END IF;
  IF NEW.done THEN
    UPDATE presentes p SET estado = 'embrulhado', updated_at = now(),
           estados = p.estados || jsonb_build_object('embrulhado', to_char(now() AT TIME ZONE 'Europe/Lisbon', 'YYYY-MM-DD'))
      FROM presentes_destinatarios d
     WHERE p.task_id = NEW.task_id AND d.id = p.destinatario_id
       AND d.nome || ' — ' || p.titulo = NEW.title AND p.estado IN ('chegou', 'feito', 'comprado', 'enviado');
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE presentes p SET estado = 'chegou', updated_at = now()
      FROM presentes_destinatarios d
     WHERE p.task_id = NEW.task_id AND d.id = p.destinatario_id
       AND d.nome || ' — ' || p.titulo = NEW.title AND p.estado = 'embrulhado';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS presentes_passo ON task_items;
CREATE TRIGGER presentes_passo
  AFTER INSERT OR UPDATE OF done ON task_items
  FOR EACH ROW EXECUTE FUNCTION presentes_passo();

-- Emails de rotinas (1 dez 2026): cada envio fica com a vez da rotina que se
-- fechou a seguir a ele, e nao com a rotina, que ja anda no mes seguinte.
-- Idempotente: o que ja esta numa copia fechada nao tem copias depois de si.
UPDATE email_envios e
   SET task_id = (SELECT c.id FROM tasks c
                   WHERE c.series_id = e.task_id AND c.completed_at >= e.created_at
                   ORDER BY c.completed_at LIMIT 1)
 WHERE EXISTS (SELECT 1 FROM tasks c
                WHERE c.series_id = e.task_id AND c.completed_at >= e.created_at);

-- Agenda -> Google de cada pessoa (12 dez 2026, pedido do Marco): todos os
-- eventos da Agenda vao para o calendario Google de cada pessoa que vai.
-- Por omissao um evento novo vai; os que ja existiam passam a ir, uma vez.
-- A copia continua a poder ser tirada a um evento na janela dele.
ALTER TABLE events ALTER COLUMN no_google SET DEFAULT TRUE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settings WHERE key = 'eventos_todos_no_google') THEN
    RETURN;
  END IF;
  UPDATE events SET no_google = TRUE WHERE origin = 'real' AND NOT no_google;
  INSERT INTO settings (key, value)
  VALUES ('eventos_todos_no_google', now()::text)
  ON CONFLICT (key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[farol] nao foi possivel marcar os eventos para o Google: %', SQLERRM;
END $$;

-- Obras (28 dez 2026). Uma obra e um projeto como os outros, mas quem a faz
-- nao e gente da casa: o empreiteiro, o eletricista, o carpinteiro. Por isso
-- o responsavel na obra e os intervenientes de uma tarefa sao texto livre, e
-- nao pessoas do agregado. Cada projeto ganha uma fase, uma ordem, uma lista
-- de material e uma lista de contactos (os do programa valem para os projetos
-- dele). O manual em PDF e a apresentacao saem daqui (src/obras.js).
ALTER TABLE projects ADD COLUMN IF NOT EXISTS fase      TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ordem_txt TEXT;
ALTER TABLE tasks    ADD COLUMN IF NOT EXISTS executor       TEXT;
ALTER TABLE tasks    ADD COLUMN IF NOT EXISTS intervenientes TEXT;

CREATE TABLE IF NOT EXISTS project_materiais (
  id         SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  nome       TEXT NOT NULL,
  quantidade TEXT,
  quem       TEXT,
  estado     TEXT NOT NULL DEFAULT 'por_comprar',
  notas      TEXT,
  sort       DOUBLE PRECISION NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS project_materiais_idx ON project_materiais (project_id, sort);
-- estado: 'por_comprar' | 'por_orcamentar' | 'encomendado' | 'comprado' | 'na_obra'
--         'por_trazer' | 'trazido' | 'por_fazer' | 'por_confirmar' | 'feito'

-- A lista de compras da casa (1 jan 2027). O material de um projeto passa a
-- servir tambem para as compras e para a mudanca: cada linha diz a que lista
-- pertence (comprar, trazer de outra casa, mandar fazer), em que divisao fica
-- e com que prioridade. A linha sem lista e material de obra, como ate aqui.
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS lista      TEXT;
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS divisao    TEXT;
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS categoria  TEXT;
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS prioridade TEXT;
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS medidas    TEXT;
ALTER TABLE project_materiais ADD COLUMN IF NOT EXISTS preco      NUMERIC(10,2);
-- prioridade: 'essencial' | 'importante' | 'pode_esperar'; preco: por unidade

CREATE TABLE IF NOT EXISTS project_contactos (
  id         SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  nome       TEXT NOT NULL,
  papel      TEXT,
  telefone   TEXT,
  email      TEXT,
  notas      TEXT,
  sort       DOUBLE PRECISION NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS project_contactos_idx ON project_contactos (project_id, sort);

-- Fotos e plantas de uma obra (28 dez 2026): o espaco como esta, as plantas,
-- as simulacoes. Guardam-se na base e nao no bucket porque sao poucas, ja
-- chegam reduzidas pelo browser, e assim o manual e a apresentacao leem-nas
-- sem depender de mais nada.
CREATE TABLE IF NOT EXISTS project_fotos (
  id         SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  legenda    TEXT,
  tipo       TEXT NOT NULL DEFAULT 'foto',
  mime       TEXT NOT NULL,
  largura    INTEGER,
  altura     INTEGER,
  dados      BYTEA NOT NULL,
  sort       DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS project_fotos_idx ON project_fotos (project_id, sort);
-- tipo: 'foto' | 'planta' | 'simulacao'

-- O calendario do trabalho (1 jan 2027, pedido do Marco): um evento
-- profissional vai tambem, por convite, ao email do trabalho de quem vai. O
-- convidado fica na copia que o Farol ja poe no Google dessa pessoa, e e a
-- Google que manda o convite, as correcoes e o cancelamento.
-- events.trabalho: NULL = conforme a area (a do emprego); TRUE/FALSE = o que
-- se escolheu na janela do evento.
ALTER TABLE people ADD COLUMN IF NOT EXISTS email_trabalho TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS trabalho BOOLEAN;
ALTER TABLE event_google ADD COLUMN IF NOT EXISTS convidado TEXT;
ALTER TABLE event_google ADD COLUMN IF NOT EXISTS marca TEXT;
