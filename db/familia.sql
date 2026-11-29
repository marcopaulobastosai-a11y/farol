-- Familia: o cofre de cada pessoa e os sonhos da casa.
-- Corre em cada arranque: tudo idempotente.

-- O cofre guarda o que IDENTIFICA um cartao ou um documento, nunca o que
-- serve para pagar: de um cartao bancario so o banco, os ultimos 4 digitos e
-- a validade. O numero completo, o CVV e o PIN nao entram (o servidor corta).
CREATE TABLE IF NOT EXISTS fam_cofre (
  id          SERIAL PRIMARY KEY,
  person_id   INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL DEFAULT 'id',          -- 'banco' (cartao) | 'conta' | 'id'
  nome        TEXT NOT NULL,                       -- Cartao de Cidadao, Classic Dual...
  entidade    TEXT,                                -- banco ou entidade emissora
  ultimos4    TEXT,                                -- so cartoes bancarios
  numero      TEXT,                                -- so documentos de identificacao
  validade    DATE,
  document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  nota        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fam_cofre_pessoa ON fam_cofre (person_id);

-- Contas bancarias pessoais (tipo 'conta'): o banco e o IBAN, que e o que se
-- da a quem tem de pagar. Nos cartoes, o subtipo diz se e de debito ou de
-- credito. O favorito sobe ao topo da ficha da pessoa.
ALTER TABLE fam_cofre ADD COLUMN IF NOT EXISTS subtipo  TEXT;   -- cartao: debito|credito|pre-pago; conta: ordem|poupanca
ALTER TABLE fam_cofre ADD COLUMN IF NOT EXISTS iban     TEXT;   -- so contas
ALTER TABLE fam_cofre ADD COLUMN IF NOT EXISTS favorito BOOLEAN NOT NULL DEFAULT FALSE;

-- Os sonhos (e os pensamentos que ficam entre eles) da sub-area Sonhos.
CREATE TABLE IF NOT EXISTS fam_sonhos (
  id          SERIAL PRIMARY KEY,
  tipo        TEXT NOT NULL DEFAULT 'sonho',       -- 'sonho' | 'pensamento'
  titulo      TEXT,
  texto       TEXT,
  horizonte   TEXT NOT NULL DEFAULT 'cinco',       -- 'ano' | 'cinco' | 'vida'
  quem        TEXT,                                -- Familia, Ana Lucia e Marco Paulo...
  autor_id    INTEGER REFERENCES people(id) ON DELETE SET NULL,
  project_id  INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  conta_id    INTEGER,
  meta        NUMERIC(14,2),
  cor         TEXT,
  foto        BYTEA,
  foto_tipo   TEXT,
  ordem       INTEGER NOT NULL DEFAULT 0,
  cumprido    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fam_sonho_passos (
  id         SERIAL PRIMARY KEY,
  sonho_id   INTEGER NOT NULL REFERENCES fam_sonhos(id) ON DELETE CASCADE,
  texto      TEXT NOT NULL,
  quando     TEXT,
  feito      BOOLEAN NOT NULL DEFAULT FALSE,
  task_id    INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  ordem      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS fam_sonho_passos_sonho ON fam_sonho_passos (sonho_id);

-- Contas e acessos de cada pessoa (sites, apps, portais): o MAPA, nunca a
-- palavra-passe. Que conta existe, em nome de quem, com que utilizador, onde
-- vive a palavra-passe e como se recupera. A base nao tem cifra em repouso e
-- o repositorio e publico, por isso nao ha coluna para a palavra-passe e o
-- servidor recusa notas que pareçam trazer uma.
CREATE TABLE IF NOT EXISTS fam_acessos (
  id          SERIAL PRIMARY KEY,
  person_id   INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  servico     TEXT NOT NULL,                       -- Portal das Finanças, Netflix...
  url         TEXT,
  utilizador  TEXT,                                -- email, NIF, nome de utilizador
  categoria   TEXT NOT NULL DEFAULT 'outro',
  guardada_em TEXT,                                -- onde vive a palavra-passe
  dois_fatores TEXT,                               -- nenhum|sms|app|email|chave|cmd
  recuperacao TEXT,                                -- email/telemóvel de recuperação
  nota        TEXT,
  favorito    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fam_acessos_pessoa ON fam_acessos (person_id);
-- A entrada correspondente no Bitwarden (29 nov 2026): o Farol cria a conta no
-- cofre do Marco e guarda so o identificador; a palavra-passe fica la.
ALTER TABLE fam_acessos ADD COLUMN IF NOT EXISTS bw_item_id TEXT;
