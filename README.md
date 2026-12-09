# Mapa da cidade — Apocalipse

Mapa da cidade para a mesa, no estilo GPS. Funciona só com o GitHub (grátis) e o navegador. Não precisa de mais nada.

- **Jogadores:** abrem `https://doug3011.github.io/mapa-apocalipse/` e veem só os locais liberados. O mapa se atualiza sozinho a cada 30 segundos.
- **Mestre:** abre `https://doug3011.github.io/mapa-apocalipse/mestre.html` e digita a senha. Lá dá para ver todos os locais e escolher o que os jogadores enxergam.

> O que está escondido fica num arquivo criptografado (`locais-mestre.enc.json`). Sem a senha, ninguém lê, nem olhando o código. A página do mestre não tem link no site dos jogadores, e quem protege de verdade é a senha.

---

## 1. Abrir o mapa do mestre

1. Abra o link do mestre (acima).
2. Digite a senha e clique em **Entrar**.
3. No painel da esquerda aparecem todos os locais. Os que estão escondidos dos jogadores aparecem no mapa com 🔒 e borda tracejada.

## 2. Criar o token do GitHub (uma vez só, em cada computador)

O token deixa a página do mestre salvar as mudanças no GitHub sozinha. Ele fica guardado **só no navegador daquele computador**.

1. Entre no GitHub com a sua conta.
2. Clique na sua foto (canto de cima, à direita) → **Settings**.
3. Lá embaixo no menu da esquerda: **Developer settings** → **Personal access tokens** → **Fine-grained tokens**.
4. Clique em **Generate new token**.
5. Preencha:
   - **Token name:** `mapa do mestre` (qualquer nome).
   - **Expiration:** escolha a maior opção (ou "Custom" e uma data depois do fim da campanha).
   - **Repository access:** marque **Only select repositories** e escolha **mapa-apocalipse**.
   - **Permissions** → **Repository permissions** → **Contents:** troque para **Read and write**. (Não precisa de mais nenhuma.)
6. Clique em **Generate token** e **copie** o código que começa com `github_pat_`. Ele só aparece uma vez.
7. No mapa do mestre, clique em **⚙️ Configurar**, cole o token e clique em **Salvar e testar**.

Pronto. A faixa de cima do painel vai dizer "Conectado ao GitHub".

## 3. Revelar e esconder um local (durante a sessão)

1. No painel, ache o local (role a lista ou use a busca 🔎).
2. Ligue a chavinha ao lado do nome para **mostrar** aos jogadores. Desligue para **esconder**.
3. A faixa de cima mostra "publicando…" e depois "✅ Publicado".
4. Os jogadores veem a mudança sozinhos, sem recarregar a página, geralmente em até 1–2 minutos.

Quando um local está escondido, os jogadores **continuam vendo a construção** no mapa (muros, prédios, relevo), mas sem ícone, nome nem descrição.

## 4. Base dos jogadores

Clique em **🏕️ Colocar base dos jogadores** e depois clique no lugar do mapa. A base já fica visível para eles. Para mudar de lugar, use o mesmo botão de novo.

## 5. Editar um local

Clique no nome do local (na lista ou no mapa). Dá para trocar o nome, o ícone, a cor, a categoria, a descrição e a posição (**Mover no mapa**). Clique em **Salvar**: o arquivo criptografado é atualizado sozinho.
Também dá para criar locais novos com **➕ Novo local** (começam escondidos).

## 6. Trocar a senha do mestre

**⚙️ Configurar** → **Senha** → digite a nova senha duas vezes → **Trocar senha**. Com token, ela é publicada sozinha. A senha antiga para de funcionar quando o "✅ Publicado" aparecer.

## 7. O token expirou (ou deu erro)

A faixa do painel fica vermelha com "token inválido ou expirado". Aí:

1. Crie um token novo (passo 2) e cole em **⚙️ Configurar**. As mudanças pendentes são publicadas na hora.
2. **Ou**, sem token: **⚙️ Configurar** → **Baixar revelados.json** (e **Baixar locais-mestre.enc.json**, se você editou algum local). Depois abra `https://github.com/doug3011/mapa-apocalipse`, clique em **Add file** → **Upload files**, arraste os arquivos baixados e clique em **Commit changes**. Em 1–2 minutos o site atualiza.

## 8. Esqueci a senha

Não dá para recuperar a senha. Por isso:

- De vez em quando, use **⚙️ Configurar** → **Baixar backup (texto puro)** e guarde esse arquivo **só no seu computador**. Ele tem todos os segredos: **nunca** suba ele para o GitHub.
- Se esquecer a senha: abra o mapa do mestre, digite uma **senha nova** no campo, clique em **"Esqueci a senha: abrir o backup"** e escolha o arquivo de backup. Depois publique (com token) ou baixe e suba os arquivos.

## Botões do mapa

- **＋ / －:** aproximar e afastar (ou use a rodinha do mouse, ou pinça no celular).
- **⤢:** ver a cidade inteira.
- **3D:** vista inclinada com relevo. Pode pesar em PC fraco; é opcional.
- **💥:** liga ou desliga carros, entulho e crateras. Desligue se ficar lento.
- **🏷️:** nomes das ruas e bairros.
- **ℹ️:** legenda.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | página dos jogadores |
| `mestre.html`, `mestre.js` | página do mestre |
| `cidade.js`, `estilo.css` | o desenho da cidade (só formas, sem nomes) |
| `cripto.js` | criptografia (Web Crypto do navegador) |
| `revelados.json` | locais que os jogadores podem ver |
| `locais-mestre.enc.json` | todos os locais, criptografados |
| `config.js` | nome do usuário e do repositório no GitHub |
