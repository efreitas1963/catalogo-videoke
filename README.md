# Catálogo do Videokê

Lista pesquisável das músicas do videokê (código, música, cantor e início da letra), publicada na Vercel.

- `index.html` – a página
- `musicas.json` – a lista principal; cada linha é `["código", "MÚSICA", "Cantor", "Início da letra"]`
- `api/musicas-novas.js` – guarda as músicas que o dono adiciona pelo site (Vercel Blob)

## Adicionar músicas pelo site
Toque no **cadeado** (ao lado dos botões de ordem), digite a senha e use o botão **+ Adicionar música**.
A senha fica na variável de ambiente `ADMIN_SENHA` do projeto na Vercel.

## Precisa na Vercel
- Um Blob Store ligado ao projeto (cria a variável `BLOB_READ_WRITE_TOKEN`)
- A variável `ADMIN_SENHA`
