// Músicas adicionadas pelo dono, guardadas no Vercel Blob (arquivo dados/musicas-novas.json).
// GET  -> { musicas: [[codigo, musica, cantor, inicio, data], ...] }   (público)
// POST -> { senha, acao: 'entrar' | 'adicionar' | 'remover', musica?, codigo? }  (precisa da senha ADMIN_SENHA)
import { put, list } from '@vercel/blob';
import { timingSafeEqual, createHash } from 'node:crypto';

const ARQUIVO = 'dados/musicas-novas.json';

async function ler() {
  const { blobs } = await list({ prefix: ARQUIVO, limit: 1 });
  const b = blobs.find((x) => x.pathname === ARQUIVO);
  if (!b) return [];
  const r = await fetch(b.url + '?v=' + Date.parse(b.uploadedAt), { cache: 'no-store' });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j) ? j : [];
}

async function gravar(musicas) {
  await put(ARQUIVO, JSON.stringify(musicas), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

function senhaOk(s) {
  const certa = process.env.ADMIN_SENHA || '';
  if (!certa || typeof s !== 'string') return false;
  const a = createHash('sha256').update(s).digest();
  const b = createHash('sha256').update(certa).digest();
  return timingSafeEqual(a, b);
}

const txt = (v, max) => String(v ?? '').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ musicas: await ler() });
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (!senhaOk(body.senha)) return res.status(401).json({ erro: 'Senha errada.' });

    if (body.acao === 'entrar') return res.status(200).json({ ok: true });

    const musicas = await ler();
    if (body.acao === 'adicionar') {
      const m = Array.isArray(body.musica) ? body.musica : [];
      let codigo = txt(m[0], 6).replace(/\D/g, '');
      if (codigo.length === 4) codigo = '0' + codigo;
      const musica = txt(m[1], 120).toUpperCase(), cantor = txt(m[2], 120), inicio = txt(m[3], 160);
      if (!/^\d{5,6}$/.test(codigo) || !musica || !cantor) return res.status(400).json({ erro: 'Preencha código, música e cantor.' });
      if (musicas.some((x) => x[0] === codigo)) return res.status(409).json({ erro: 'O código ' + codigo + ' já foi adicionado.' });
      musicas.push([codigo, musica, cantor, inicio, new Date().toISOString().slice(0, 10)]);
    } else if (body.acao === 'remover') {
      const codigo = txt(body.codigo, 6);
      const i = musicas.findIndex((x) => x[0] === codigo);
      if (i < 0) return res.status(404).json({ erro: 'Música não encontrada.' });
      musicas.splice(i, 1);
    } else {
      return res.status(400).json({ erro: 'Ação desconhecida.' });
    }
    await gravar(musicas);
    return res.status(200).json({ musicas });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: 'Erro no servidor.' });
  }
}
