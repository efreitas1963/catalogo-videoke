// Músicas adicionadas pelo dono, guardadas no Vercel Blob.
// Cada música é um arquivo próprio: dados/novas/<codigo>.json  -> ["codigo","MÚSICA","Cantor","início","data"]
// (antes era um arquivo único, dados/musicas-novas.json; ele é migrado automaticamente no primeiro POST)
// Um arquivo por música evita perder músicas quando duas são salvas em seguida.
// GET  -> { musicas: [...] }   (público)
// POST -> { senha, acao: 'entrar' | 'adicionar' | 'remover', musica?, codigo? }  (precisa da senha ADMIN_SENHA)
import { put, list, del } from '@vercel/blob';
import { timingSafeEqual, createHash } from 'node:crypto';

const PASTA = 'dados/novas/';
const ANTIGO = 'dados/musicas-novas.json';

async function listar(prefix) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

async function baixar(b) {
  const r = await fetch(b.url + '?v=' + Date.parse(b.uploadedAt), { cache: 'no-store' });
  if (!r.ok) return null;
  return r.json();
}

async function ler() {
  const blobs = await listar(PASTA);
  const itens = (await Promise.all(blobs.map(baixar))).filter(Array.isArray);
  // músicas que ainda estão no arquivo antigo
  const velho = (await listar(ANTIGO)).find((b) => b.pathname === ANTIGO);
  if (velho) {
    const j = await baixar(velho);
    if (Array.isArray(j)) for (const m of j) if (!itens.some((x) => x[0] === m[0])) itens.push(m);
  }
  itens.sort((a, b) => String(a[4]).localeCompare(String(b[4])) || a[0].localeCompare(b[0]));
  return itens;
}

const gravar = (m) =>
  put(PASTA + m[0] + '.json', JSON.stringify(m), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
  });

async function migrar() {
  const velho = (await listar(ANTIGO)).find((b) => b.pathname === ANTIGO);
  if (!velho) return;
  const j = await baixar(velho);
  if (Array.isArray(j)) {
    const ja = new Set((await listar(PASTA)).map((b) => b.pathname));
    for (const m of j) if (!ja.has(PASTA + m[0] + '.json')) await gravar(m);
  }
  await del(velho.url);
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

    await migrar();

    if (body.acao === 'adicionar') {
      const m = Array.isArray(body.musica) ? body.musica : [];
      let codigo = txt(m[0], 6).replace(/\D/g, '');
      if (codigo.length === 4) codigo = '0' + codigo;
      const musica = txt(m[1], 120).toUpperCase(), cantor = txt(m[2], 120), inicio = txt(m[3], 160);
      if (!/^\d{5,6}$/.test(codigo) || !musica || !cantor) return res.status(400).json({ erro: 'Preencha código, música e cantor.' });
      const ja = (await listar(PASTA + codigo + '.json')).some((b) => b.pathname === PASTA + codigo + '.json');
      if (ja) return res.status(409).json({ erro: 'O código ' + codigo + ' já foi adicionado.' });
      const nova = [codigo, musica, cantor, inicio, new Date().toISOString().slice(0, 10)];
      await gravar(nova);
      const lista = await ler();
      if (!lista.some((x) => x[0] === codigo)) lista.push(nova);
      return res.status(200).json({ musicas: lista });
    } else if (body.acao === 'remover') {
      const codigo = txt(body.codigo, 6);
      const b = (await listar(PASTA + codigo + '.json')).find((x) => x.pathname === PASTA + codigo + '.json');
      if (!b) return res.status(404).json({ erro: 'Música não encontrada.' });
      await del(b.url);
      return res.status(200).json({ musicas: (await ler()).filter((x) => x[0] !== codigo) });
    } else {
      return res.status(400).json({ erro: 'Ação desconhecida.' });
    }
    return res.status(200).json({ musicas: await ler() });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: 'Erro no servidor.' });
  }
}
