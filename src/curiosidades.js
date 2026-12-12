'use strict';
/**
 * Farol - Curiosidades (12 dez 2026): ligacoes e sitios guardados para ver
 * mais tarde. Nasceu das notas soltas do Mac (reels do Instagram, sites de
 * hoteis, restaurantes a experimentar) que estavam a ocupar as Notas.
 *
 *   GET    /api/curiosidades              lista (mais recentes primeiro)
 *   POST   /api/curiosidades              { titulo, url?, categoria?, nota?, guardado_em? }
 *   POST   /api/curiosidades/importar     { itens: [...] } - ignora repetidos (mesmo url ou titulo)
 *   PATCH  /api/curiosidades/:id          { titulo, url, categoria, nota, visto }
 *   DELETE /api/curiosidades/:id
 */
const { query } = require('./db');

const CATEGORIAS = ['Viagens', 'Restaurantes', 'Compras', 'Aprender', 'Outros'];

let pronto = null;
function preparar() {
  if (!pronto) {
    pronto = query(`
      CREATE TABLE IF NOT EXISTS curiosidades (
        id           SERIAL PRIMARY KEY,
        titulo       TEXT NOT NULL,
        url          TEXT,
        categoria    TEXT NOT NULL DEFAULT 'Outros',
        nota         TEXT,
        origem       TEXT,
        guardado_em  DATE,
        visto        BOOLEAN NOT NULL DEFAULT false,
        visto_em     TIMESTAMPTZ,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS curiosidades_visto ON curiosidades (visto, guardado_em DESC);
    `).catch((e) => { pronto = null; throw e; });
  }
  return pronto;
}

const txt = (v, max) => (v == null ? null : (String(v).trim().slice(0, max) || null));
function urlOk(u) {
  u = txt(u, 2000);
  if (!u) return null;
  return /^https?:\/\//i.test(u) ? u : null;
}
function categoria(c) {
  c = txt(c, 40);
  return CATEGORIAS.indexOf(c) >= 0 ? c : 'Outros';
}
function data(d) {
  d = txt(d, 10);
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}
function limpar(b) {
  return {
    titulo: txt(b.titulo, 300),
    url: urlOk(b.url),
    categoria: categoria(b.categoria),
    nota: txt(b.nota, 4000),
    origem: txt(b.origem, 80),
    guardado_em: data(b.guardado_em)
  };
}

const COLS = `id, titulo, url, categoria, nota, origem, to_char(guardado_em, 'YYYY-MM-DD') AS guardado_em,
              visto, visto_em, created_at`;

async function listar() {
  await preparar();
  return (await query(`SELECT ${COLS} FROM curiosidades
                       ORDER BY visto, COALESCE(guardado_em, created_at::date) DESC, id DESC`)).rows;
}

function instalar(app) {
  app.get('/api/curiosidades', async (_req, res) => {
    try { res.json({ itens: await listar(), categorias: CATEGORIAS }); }
    catch (err) {
      console.error('[farol] curiosidades:', err.message);
      res.status(500).json({ error: 'Não foi possível ler as curiosidades.' });
    }
  });

  app.post('/api/curiosidades', async (req, res) => {
    try {
      await preparar();
      const o = limpar(req.body || {});
      if (!o.titulo && !o.url) return res.status(400).json({ error: 'Falta o título ou o link.' });
      const r = await query(
        `INSERT INTO curiosidades (titulo, url, categoria, nota, origem, guardado_em)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, (now() AT TIME ZONE 'Europe/Lisbon')::date))
         RETURNING ${COLS}`,
        [o.titulo || o.url, o.url, o.categoria, o.nota, o.origem || 'Farol', o.guardado_em]);
      res.json({ item: r.rows[0] });
    } catch (err) {
      console.error('[farol] curiosidades (criar):', err.message);
      res.status(500).json({ error: 'Não foi possível guardar.' });
    }
  });

  app.post('/api/curiosidades/importar', async (req, res) => {
    try {
      await preparar();
      const itens = Array.isArray(req.body && req.body.itens) ? req.body.itens.slice(0, 500) : [];
      let novos = 0; let repetidos = 0;
      for (const b of itens) {
        const o = limpar(b || {});
        if (!o.titulo && !o.url) continue;
        const ja = await query(
          `SELECT 1 FROM curiosidades WHERE (url IS NOT NULL AND url = $1) OR (url IS NULL AND $1::text IS NULL AND lower(titulo) = lower($2)) LIMIT 1`,
          [o.url, o.titulo || o.url]);
        if (ja.rows.length) { repetidos++; continue; }
        await query(
          `INSERT INTO curiosidades (titulo, url, categoria, nota, origem, guardado_em)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [o.titulo || o.url, o.url, o.categoria, o.nota, o.origem || 'Importação', o.guardado_em]);
        novos++;
      }
      res.json({ novos, repetidos, itens: await listar() });
    } catch (err) {
      console.error('[farol] curiosidades (importar):', err.message);
      res.status(500).json({ error: 'Não foi possível importar.' });
    }
  });

  app.patch('/api/curiosidades/:id(\\d+)', async (req, res) => {
    try {
      await preparar();
      const b = req.body || {};
      const sets = []; const vals = [];
      const pos = (col, v) => { vals.push(v); sets.push(col + ' = $' + vals.length); };
      if (b.titulo !== undefined) { const t = txt(b.titulo, 300); if (!t) return res.status(400).json({ error: 'O título não pode ficar vazio.' }); pos('titulo', t); }
      if (b.url !== undefined) pos('url', urlOk(b.url));
      if (b.categoria !== undefined) pos('categoria', categoria(b.categoria));
      if (b.nota !== undefined) pos('nota', txt(b.nota, 4000));
      if (b.visto !== undefined) {
        pos('visto', Boolean(b.visto));
        sets.push(Boolean(b.visto) ? 'visto_em = now()' : 'visto_em = NULL');
      }
      if (!sets.length) return res.status(400).json({ error: 'Nada para mudar.' });
      sets.push('updated_at = now()');
      vals.push(Number(req.params.id));
      const r = await query(`UPDATE curiosidades SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING ${COLS}`, vals);
      if (!r.rows.length) return res.status(404).json({ error: 'Não encontrado.' });
      res.json({ item: r.rows[0] });
    } catch (err) {
      console.error('[farol] curiosidades (mudar):', err.message);
      res.status(500).json({ error: 'Não foi possível guardar.' });
    }
  });

  app.delete('/api/curiosidades/:id(\\d+)', async (req, res) => {
    try {
      await preparar();
      await query('DELETE FROM curiosidades WHERE id = $1', [Number(req.params.id)]);
      res.json({ ok: true });
    } catch (err) {
      console.error('[farol] curiosidades (apagar):', err.message);
      res.status(500).json({ error: 'Não foi possível apagar.' });
    }
  });
}

module.exports = { instalar, CATEGORIAS };
