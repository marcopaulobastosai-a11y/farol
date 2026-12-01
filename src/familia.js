'use strict';
/**
 * Farol - a Familia por sub-areas: quem vive em cada uma, o cofre de cada
 * pessoa e os sonhos da casa.
 *
 * Cada sub-area da Familia (Ana Lucia e Marco Paulo, Meninos, Pais Bastos,
 * Brownie) e a vida de algumas pessoas: o mapa sub-area -> pessoas fica em
 * settings ('familia_pessoas'), para nao mexer na tabela das areas.
 *
 * O cofre guarda o que identifica um cartao ou um documento. De um cartao
 * bancario so o banco, os ultimos 4 digitos e a validade: o servidor corta
 * o resto, venha o que vier. So o abrem os adultos da casa com conta no
 * Farol (e o administrador).
 */
const fs = require('fs');
const path = require('path');
const { query } = require('./db');
const bw = require('./bitwarden');
const multer = require('multer');
const fotoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

const all = async (sql, params) => (await query(sql, params)).rows;
const limpar = (v) => { if (v === undefined || v === null) return null; const s = String(v).trim(); return s ? s : null; };
const dia = (v) => (limpar(v) && /^\d{4}-\d{2}-\d{2}$/.test(String(v).trim()) ? String(v).trim() : null);
const MAX_FOTO = 1500 * 1024;
const HORIZONTES = ['ano', 'cinco', 'vida'];

function erro(status, msg) { const e = new Error(msg); e.status = status; return e; }
function falha(res, err, onde) {
  if (err && err.status) return res.status(err.status).json({ error: err.message });
  console.error('[farol] familia ' + onde + ':', err && err.message);
  return res.status(500).json({ error: 'Não foi possível ' + onde + '.' });
}

async function preparar() {
  await query(fs.readFileSync(path.join(__dirname, '..', 'db', 'familia.sql'), 'utf8'));
  console.log('[farol] familia: tabelas prontas.');
}

async function mapaPessoas() {
  const r = await all("SELECT value FROM settings WHERE key = 'familia_pessoas'");
  try { return r.length ? JSON.parse(r[0].value) || {} : {}; } catch (e) { return {}; }
}

function instalar(app, { sessao, ehAdmin, authAtiva }) {
  /* Quem pode abrir o cofre: com o login desligado (desenvolvimento) toda a
     gente; senao o administrador e os adultos da casa com conta no Farol. */
  async function podeCofre(req) {
    if (!authAtiva()) return true;
    const s = sessao(req);
    if (!s || !s.email) return false;
    if (ehAdmin(s.email)) return true;
    const p = await all("SELECT 1 FROM people WHERE lower(conta_email) = lower($1) AND kind = 'adulto' AND active", [s.email]);
    return p.length > 0;
  }
  async function exigeCofre(req) { if (!(await podeCofre(req))) throw erro(403, 'O cofre só abre para os adultos da casa.'); }

  app.get('/api/familia', async (req, res) => {
    try { res.json({ pessoas: await mapaPessoas(), cofre: await podeCofre(req) }); }
    catch (e) { falha(res, e, 'ler a família'); }
  });

  app.put('/api/familia/pessoas', async (req, res) => {
    try {
      const b = req.body || {};
      const ctx = Number(b.context_id);
      if (!ctx) throw erro(400, 'Falta a sub-área.');
      const ids = [...new Set((Array.isArray(b.pessoas) ? b.pessoas : []).map(Number).filter(Boolean))];
      const m = await mapaPessoas();
      if (ids.length) m[ctx] = ids; else delete m[ctx];
      await query(`INSERT INTO settings (key, value) VALUES ('familia_pessoas', $1)
                   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(m)]);
      res.json({ pessoas: m });
    } catch (e) { falha(res, e, 'gravar as pessoas da sub-área'); }
  });

  /* ---------------- cofre ---------------- */
  const COFRE_SQL = `SELECT c.id, c.person_id, c.tipo, c.nome, c.entidade, c.ultimos4, c.numero, c.subtipo, c.iban, c.favorito,
                            to_char(c.validade, 'YYYY-MM-DD') AS validade, c.document_id, c.nota,
                            d.name AS documento, (SELECT l.inbox_id FROM inbox_links l WHERE l.target_type = 'documento' AND l.target_id = d.id ORDER BY l.inbox_id LIMIT 1) AS ficheiro
                       FROM fam_cofre c LEFT JOIN documents d ON d.id = c.document_id`;

  function ibanValido(ib) {
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(ib)) return false;
    const r = (ib.slice(4) + ib.slice(0, 4)).replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
    let m = 0;
    for (const d of r) m = (m * 10 + Number(d)) % 97;
    return m === 1;
  }

  function corpoCofre(b, parcial) {
    const o = {};
    const tipo = ['banco', 'conta'].indexOf(b.tipo) >= 0 ? b.tipo : 'id';
    if (!parcial || b.tipo !== undefined) o.tipo = tipo;
    if (!parcial || b.nome !== undefined) { o.nome = limpar(b.nome); if (!o.nome) throw erro(400, 'Falta o nome.'); }
    if (b.entidade !== undefined) o.entidade = limpar(b.entidade);
    if (b.validade !== undefined) o.validade = dia(b.validade);
    if (b.document_id !== undefined) o.document_id = Number(b.document_id) || null;
    if (b.nota !== undefined) o.nota = limpar(b.nota);
    /* Os digitos de um cartao: so os ultimos 4, sempre. */
    if (b.ultimos4 !== undefined) {
      const dig = String(b.ultimos4 || '').replace(/\D/g, '');
      o.ultimos4 = dig ? dig.slice(-4) : null;
    }
    if (b.numero !== undefined) o.numero = limpar(b.numero);
    if (b.subtipo !== undefined) o.subtipo = limpar(b.subtipo) || null;
    if (b.favorito !== undefined) o.favorito = Boolean(b.favorito);
    /* O IBAN vai sem espacos e em maiusculas, e tem de passar o controlo. */
    if (b.iban !== undefined) {
      const ib = String(b.iban || '').replace(/\s+/g, '').toUpperCase();
      if (ib && !ibanValido(ib)) throw erro(400, 'Esse IBAN não está certo — confirma os algarismos.');
      o.iban = ib || null;
    }
    const t = o.tipo || b.tipo;
    if (t === 'banco' || t === 'conta') o.numero = null;
    if (t === 'conta') o.ultimos4 = null;
    return o;
  }

  app.get('/api/cofre', async (req, res) => {
    try {
      await exigeCofre(req);
      const ids = String(req.query.pessoas || '').split(',').map(Number).filter(Boolean);
      const linhas = ids.length
        ? await all(COFRE_SQL + ' WHERE c.person_id = ANY($1::int[]) ORDER BY c.tipo, c.nome', [ids])
        : await all(COFRE_SQL + ' ORDER BY c.person_id, c.tipo, c.nome');
      res.json({ itens: linhas });
    } catch (e) { falha(res, e, 'abrir o cofre'); }
  });

  app.post('/api/cofre', async (req, res) => {
    try {
      await exigeCofre(req);
      const b = req.body || {};
      const pid = Number(b.person_id);
      if (!pid) throw erro(400, 'Falta a pessoa.');
      const o = corpoCofre(b, false);
      const r = await all(`INSERT INTO fam_cofre (person_id, tipo, nome, entidade, ultimos4, numero, validade, document_id, nota,
                                                  subtipo, iban, favorito)
                           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [pid, o.tipo, o.nome, o.entidade || null, o.ultimos4 || null, o.numero || null, o.validade || null, o.document_id || null, o.nota || null,
         o.subtipo || null, o.iban || null, Boolean(o.favorito)]);
      res.json({ id: r[0].id });
    } catch (e) { falha(res, e, 'guardar no cofre'); }
  });

  app.patch('/api/cofre/:id(\\d+)', async (req, res) => {
    try {
      await exigeCofre(req);
      const o = corpoCofre(req.body || {}, true);
      const k = Object.keys(o);
      if (k.length) {
        const vals = k.map((x) => o[x]);
        vals.push(Number(req.params.id));
        await query('UPDATE fam_cofre SET ' + k.map((x, i) => x + ' = $' + (i + 1)).join(', ') + ' WHERE id = $' + vals.length, vals);
      }
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'gravar no cofre'); }
  });

  app.delete('/api/cofre/:id(\\d+)', async (req, res) => {
    try { await exigeCofre(req); await query('DELETE FROM fam_cofre WHERE id = $1', [Number(req.params.id)]); res.json({ ok: true }); }
    catch (e) { falha(res, e, 'apagar do cofre'); }
  });

  /* ---------------- fotografia do cartao ---------------- */
  /* O Marco quer (1 dez 2026) a fotografia da FRENTE de cada cartao no Farol;
     o PIN e o codigo de seguranca ficam na app Palavras-passe da Apple, nunca
     aqui. A fotografia vira um documento da pessoa, ligado ao cartao. */
  app.post('/api/cofre/:id(\\d+)/foto', fotoUpload.single('foto'), async (req, res) => {
    try {
      await exigeCofre(req);
      const f = req.file;
      if (!f) throw erro(400, 'Escolhe a fotografia.');
      if (!/^image\//.test(f.mimetype) && f.mimetype !== 'application/pdf') throw erro(400, 'A fotografia tem de ser uma imagem ou um PDF.');
      const id = Number(req.params.id);
      const c = (await all('SELECT person_id, tipo, nome, entidade, ultimos4 FROM fam_cofre WHERE id = $1', [id]))[0];
      if (!c) throw erro(404, 'Cartão não encontrado.');
      const inbox = require('./inbox');
      if (typeof inbox.anexarAoDocumento !== 'function' || !inbox.bucketPronto()) throw erro(503, 'O armazenamento de ficheiros ainda não está pronto.');
      const nome = ['Cartão', c.entidade, c.nome, c.ultimos4 ? '···' + c.ultimos4 : null].filter(Boolean).join(' ') + ' (frente)';
      const doc = (await all(
        `INSERT INTO documents (name, person_id, kind, aprovado, origin, sort)
         VALUES ($1, $2, 'cartao', TRUE, 'real', COALESCE((SELECT max(sort) + 1 FROM documents), 1)) RETURNING id`,
        [nome, c.person_id]))[0].id;
      try { await inbox.anexarAoDocumento(doc, f.buffer, f.originalname || 'cartao.jpg', f.mimetype); }
      catch (e) { await query('DELETE FROM documents WHERE id = $1', [doc]); throw e; }
      await query('UPDATE fam_cofre SET document_id = $1 WHERE id = $2', [doc, id]);
      res.json({ ok: true, document_id: doc });
    } catch (e) { falha(res, e, 'guardar a fotografia do cartão'); }
  });

  /* ---------------- contas e acessos (o mapa, sem palavras-passe) ---------------- */
  const CATEGORIAS = ['email', 'banco', 'governo', 'saude', 'escola', 'trabalho', 'compras', 'casa', 'lazer', 'redes', 'outro'];
  const DOIS_F = ['nenhum', 'sms', 'app', 'email', 'chave', 'cmd'];
  /* Nada de palavras-passe: nem campo, nem «password: ...» escondida na nota. */
  const PARECE_SEGREDO = /(pass(word|wd)?|senha|palavra[\s-]?passe|pin|c[oó]digo)\s*[:=]/i;
  function corpoAcesso(b, parcial) {
    const proibidos = Object.keys(b).filter((k) => /pass|senha|palavra|secret|pin$/i.test(k));
    if (proibidos.length) throw erro(400, 'O Farol não guarda palavras-passe — só onde estão guardadas.');
    const o = {};
    if (!parcial || b.servico !== undefined) { o.servico = limpar(b.servico); if (!o.servico) throw erro(400, 'Falta o serviço.'); }
    if (b.url !== undefined) {
      let u = limpar(b.url);
      if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
      if (u && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u)) throw erro(400, 'Esse endereço não parece um site.');
      o.url = u;
    }
    ['utilizador', 'guardada_em', 'recuperacao', 'nota'].forEach((c) => { if (b[c] !== undefined) o[c] = limpar(b[c]); });
    if (o.nota && PARECE_SEGREDO.test(o.nota)) throw erro(400, 'A nota parece trazer uma palavra-passe ou um código. Isso fica no gestor de palavras-passe, não no Farol.');
    if (b.categoria !== undefined || !parcial) o.categoria = CATEGORIAS.includes(b.categoria) ? b.categoria : 'outro';
    if (b.dois_fatores !== undefined) o.dois_fatores = DOIS_F.includes(b.dois_fatores) ? b.dois_fatores : null;
    if (b.favorito !== undefined) o.favorito = Boolean(b.favorito);
    return o;
  }
  const ACESSOS_SQL = `SELECT id, person_id, servico, url, utilizador, categoria, guardada_em, dois_fatores, recuperacao, nota, favorito, bw_item_id,
                              to_char(updated_at, 'YYYY-MM-DD') AS atualizado
                         FROM fam_acessos`;

  /* A palavra-passe sai do corpo antes de tudo o resto: so serve para ser
     entregue ao Bitwarden e nunca e validada, gravada ou registada aqui. */
  function tirarSegredo(b) {
    const corpo = Object.assign({}, b || {});
    const segredo = typeof corpo.palavra_passe === 'string' ? corpo.palavra_passe : '';
    delete corpo.palavra_passe;
    return { corpo, segredo };
  }
  async function nomePessoa(pid) {
    const r = await all('SELECT name FROM people WHERE id = $1', [pid]);
    return r.length ? r[0].name : null;
  }

  app.get('/api/contas-online/cofre', async (req, res) => {
    try { await exigeCofre(req); res.json(await bw.estado()); }
    catch (e) { falha(res, e, 'ver o cofre do Bitwarden'); }
  });

  app.post('/api/contas-online/gerar', async (req, res) => {
    try { await exigeCofre(req); res.set('Cache-Control', 'no-store'); res.json({ palavra_passe: await bw.gerar() }); }
    catch (e) { falha(res, e, 'gerar a palavra-passe'); }
  });

  app.get('/api/contas-online', async (req, res) => {
    try {
      await exigeCofre(req);
      const pid = Number(req.query.pessoa);
      const linhas = pid
        ? await all(ACESSOS_SQL + ' WHERE person_id = $1 ORDER BY favorito DESC, categoria, lower(servico)', [pid])
        : await all(ACESSOS_SQL + ' ORDER BY person_id, categoria, lower(servico)');
      res.json({ itens: linhas });
    } catch (e) { falha(res, e, 'ler as contas e acessos'); }
  });

  app.post('/api/contas-online', async (req, res) => {
    try {
      await exigeCofre(req);
      const { corpo: b, segredo } = tirarSegredo(req.body);
      const pid = Number(b.person_id);
      if (!pid) throw erro(400, 'Falta a pessoa.');
      const o = corpoAcesso(b, false);
      /* Com o cofre ligado, a conta nasce primeiro no Bitwarden: se ele
         recusar, nada fica a meio no Farol. */
      let itemId = null;
      if (bw.ativo() && b.no_bitwarden !== false) {
        itemId = await bw.criar({ servico: o.servico, utilizador: o.utilizador, url: o.url, nota: o.nota,
                                  pessoa: await nomePessoa(pid), palavra_passe: segredo });
        o.guardada_em = 'Bitwarden';
      } else if (segredo) {
        throw erro(400, 'O cofre do Bitwarden não está ligado: a palavra-passe não pode ser guardada no Farol.');
      }
      let r;
      try {
        r = await all(`INSERT INTO fam_acessos (person_id, servico, url, utilizador, categoria, guardada_em, dois_fatores, recuperacao, nota, favorito, bw_item_id)
                       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
          [pid, o.servico, o.url || null, o.utilizador || null, o.categoria, o.guardada_em || null, o.dois_fatores || null,
           o.recuperacao || null, o.nota || null, Boolean(o.favorito), itemId]);
      } catch (e) {
        if (itemId) { try { await bw.apagar(itemId); } catch (e2) { console.error('[farol] bitwarden: entrada órfã ' + itemId); } }
        throw e;
      }
      res.json({ id: r[0].id, bw_item_id: itemId });
    } catch (e) { falha(res, e, 'guardar a conta'); }
  });

  app.patch('/api/contas-online/:id(\\d+)', async (req, res) => {
    try {
      await exigeCofre(req);
      const id = Number(req.params.id);
      const { corpo: b, segredo } = tirarSegredo(req.body);
      const o = corpoAcesso(b, true);
      const atual = (await all('SELECT person_id, servico, utilizador, url, nota, bw_item_id FROM fam_acessos WHERE id = $1', [id]))[0];
      if (!atual) throw erro(404, 'Conta não encontrada.');
      let itemId = atual.bw_item_id;
      /* O Bitwarden vai a frente: se recusar, o Farol fica como estava. */
      if (bw.ativo()) {
        if (itemId) {
          const mexe = ['servico', 'utilizador', 'url'].some((c) => o[c] !== undefined && o[c] !== atual[c]);
          if (mexe || segredo) await bw.alterar(itemId, { servico: o.servico, utilizador: o.utilizador, url: o.url, palavra_passe: segredo });
        } else if (segredo || b.para_bitwarden) {
          /* Uma conta antiga, so do mapa, passa a ter entrada no Bitwarden. */
          itemId = await bw.criar({ servico: o.servico || atual.servico, utilizador: o.utilizador !== undefined ? o.utilizador : atual.utilizador,
                                    url: o.url !== undefined ? o.url : atual.url, nota: o.nota !== undefined ? o.nota : atual.nota,
                                    pessoa: await nomePessoa(atual.person_id), palavra_passe: segredo });
          o.bw_item_id = itemId;
          o.guardada_em = 'Bitwarden';
        }
      } else if (segredo) {
        throw erro(400, 'O cofre do Bitwarden não está ligado: a palavra-passe não pode ser guardada no Farol.');
      }
      const k = Object.keys(o);
      if (k.length) {
        const vals = k.map((x) => o[x]);
        vals.push(id);
        await query('UPDATE fam_acessos SET ' + k.map((x, i) => x + ' = $' + (i + 1)).join(', ') + ', updated_at = now() WHERE id = $' + vals.length, vals);
      }
      res.json({ ok: true, bw_item_id: itemId });
    } catch (e) { falha(res, e, 'gravar a conta'); }
  });

  app.delete('/api/contas-online/:id(\\d+)', async (req, res) => {
    try {
      await exigeCofre(req);
      const id = Number(req.params.id);
      const r = await all('SELECT bw_item_id FROM fam_acessos WHERE id = $1', [id]);
      /* A entrada vai para o lixo do Bitwarden (recupera-se la durante 30 dias). */
      if (r.length && r[0].bw_item_id && bw.ativo()) await bw.apagar(r[0].bw_item_id);
      await query('DELETE FROM fam_acessos WHERE id = $1', [id]);
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'apagar a conta'); }
  });

  /* ---------------- sonhos ---------------- */
  app.get('/api/sonhos', async (req, res) => {
    try {
      const sonhos = await all(`SELECT id, tipo, titulo, texto, horizonte, quem, autor_id, project_id, conta_id, meta::float AS meta,
                                       cor, (foto IS NOT NULL) AS tem_foto, ordem, cumprido
                                  FROM fam_sonhos ORDER BY cumprido, ordem, id`);
      const passos = await all(`SELECT id, sonho_id, texto, quando, feito, task_id, ordem FROM fam_sonho_passos ORDER BY sonho_id, ordem, id`);
      sonhos.forEach((s) => { s.passos = passos.filter((p) => p.sonho_id === s.id); });
      res.json({ sonhos });
    } catch (e) { falha(res, e, 'ler os sonhos'); }
  });

  function corpoSonho(b) {
    const o = {};
    if (b.tipo !== undefined) o.tipo = b.tipo === 'pensamento' ? 'pensamento' : 'sonho';
    ['titulo', 'texto', 'quem', 'cor'].forEach((k) => { if (b[k] !== undefined) o[k] = limpar(b[k]); });
    if (b.horizonte !== undefined) o.horizonte = HORIZONTES.indexOf(b.horizonte) >= 0 ? b.horizonte : 'cinco';
    ['autor_id', 'project_id', 'conta_id', 'ordem'].forEach((k) => { if (b[k] !== undefined) o[k] = Number(b[k]) || null; });
    if (b.meta !== undefined) { const n = Number(String(b.meta || '').replace(/\s/g, '').replace(',', '.')); o.meta = isFinite(n) && n > 0 ? n : null; }
    if (b.cumprido !== undefined) o.cumprido = Boolean(b.cumprido);
    return o;
  }

  app.post('/api/sonhos', async (req, res) => {
    try {
      const o = corpoSonho(Object.assign({ tipo: 'sonho', horizonte: 'cinco' }, req.body || {}));
      if (o.tipo === 'sonho' && !o.titulo) throw erro(400, 'Falta o nome do sonho.');
      if (o.tipo === 'pensamento' && !o.texto) throw erro(400, 'Falta o pensamento.');
      const k = Object.keys(o);
      const r = await all('INSERT INTO fam_sonhos (' + k.join(', ') + ') VALUES (' + k.map((x, i) => '$' + (i + 1)).join(', ') + ') RETURNING id', k.map((x) => o[x]));
      res.json({ id: r[0].id });
    } catch (e) { falha(res, e, 'guardar o sonho'); }
  });

  app.patch('/api/sonhos/:id(\\d+)', async (req, res) => {
    try {
      const o = corpoSonho(req.body || {});
      const k = Object.keys(o);
      if (k.length) {
        const vals = k.map((x) => o[x]); vals.push(Number(req.params.id));
        await query('UPDATE fam_sonhos SET ' + k.map((x, i) => x + ' = $' + (i + 1)).join(', ') + ' WHERE id = $' + vals.length, vals);
      }
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'gravar o sonho'); }
  });

  app.delete('/api/sonhos/:id(\\d+)', async (req, res) => {
    try { await query('DELETE FROM fam_sonhos WHERE id = $1', [Number(req.params.id)]); res.json({ ok: true }); }
    catch (e) { falha(res, e, 'apagar o sonho'); }
  });

  /* A fotografia chega ja encolhida pelo browser, como data URL. */
  app.post('/api/sonhos/:id(\\d+)/foto', async (req, res) => {
    try {
      const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String((req.body || {}).foto || ''));
      if (!m) throw erro(400, 'Isso não é uma imagem que eu saiba ler.');
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > MAX_FOTO) throw erro(400, 'A fotografia é grande de mais.');
      await query('UPDATE fam_sonhos SET foto = $2, foto_tipo = $3 WHERE id = $1', [Number(req.params.id), bytes, m[1]]);
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'guardar a fotografia'); }
  });

  app.get('/api/sonhos/:id(\\d+)/foto', async (req, res) => {
    try {
      const r = await all('SELECT foto, foto_tipo FROM fam_sonhos WHERE id = $1', [Number(req.params.id)]);
      if (!r.length || !r[0].foto) return res.status(404).end();
      res.set('Content-Type', r[0].foto_tipo || 'image/jpeg');
      res.set('Cache-Control', 'private, max-age=60');
      res.send(r[0].foto);
    } catch (e) { falha(res, e, 'ler a fotografia'); }
  });

  app.post('/api/sonhos/:id(\\d+)/passos', async (req, res) => {
    try {
      const b = req.body || {};
      const t = limpar(b.texto);
      if (!t) throw erro(400, 'Falta o passo.');
      const r = await all(`INSERT INTO fam_sonho_passos (sonho_id, texto, quando, ordem)
                           VALUES ($1, $2, $3, COALESCE((SELECT max(ordem) + 1 FROM fam_sonho_passos WHERE sonho_id = $1), 0)) RETURNING id`,
        [Number(req.params.id), t, limpar(b.quando)]);
      res.json({ id: r[0].id });
    } catch (e) { falha(res, e, 'guardar o passo'); }
  });

  app.patch('/api/sonhos/passos/:id(\\d+)', async (req, res) => {
    try {
      const b = req.body || {}; const sets = [], vals = [];
      if (b.texto !== undefined) { vals.push(limpar(b.texto)); sets.push('texto = $' + vals.length); }
      if (b.quando !== undefined) { vals.push(limpar(b.quando)); sets.push('quando = $' + vals.length); }
      if (b.feito !== undefined) { vals.push(Boolean(b.feito)); sets.push('feito = $' + vals.length); }
      if (b.task_id !== undefined) { vals.push(Number(b.task_id) || null); sets.push('task_id = $' + vals.length); }
      if (sets.length) { vals.push(Number(req.params.id)); await query('UPDATE fam_sonho_passos SET ' + sets.join(', ') + ' WHERE id = $' + vals.length, vals); }
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'gravar o passo'); }
  });

  app.delete('/api/sonhos/passos/:id(\\d+)', async (req, res) => {
    try { await query('DELETE FROM fam_sonho_passos WHERE id = $1', [Number(req.params.id)]); res.json({ ok: true }); }
    catch (e) { falha(res, e, 'apagar o passo'); }
  });
}

module.exports = { instalar, preparar };
