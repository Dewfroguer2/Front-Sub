# Front-Sub

Interface simples para a API de artigos da Prova Final. O login usa Auth0; a API Java decide as permissões. A interface mostra a listagem para quem tem `read:artigos`, o formulário para quem tem `create:artigos` e a exclusão para quem tem `delete:artigos`.

## O que aparece na tela

- **Entrar/Sair:** abre o login do Auth0 e mostra o nome da pessoa autenticada.
- **Lista:** exibe título, descrição, prioridade e autor de cada registro.
- **Novo artigo e Excluir:** aparecem conforme as permissões presentes no token. A API confirma a permissão antes de executar cada ação.
- **Mensagens:** informam quando faltam configurações, o serviço está indisponível ou uma ação terminou.

## Como adaptar esta base

O visual foi mantido simples para facilitar a troca por outro tema. Ao reutilizar o front em outro exercício:

1. Altere os textos e campos em `index.html`.
2. Altere as rotas, o formato dos dados e os nomes das permissões em `src/main.js`. É ali que ficam login, listagem, criação e exclusão.
3. Altere as funções em `api/` e o destino de desenvolvimento em `vite.config.js` para as rotas da nova API. `server/proxy.js` faz apenas o encaminhamento para o servidor configurado em `API_ORIGIN`.
4. Configure o novo Domain, Client ID e Audience do Auth0 nas variáveis de ambiente. Não copie tokens ou segredos para o código.

Esta entrega mantém a integração atual de artigos; nenhuma API de outro exercício foi implementada.

## Desenvolvimento local

Requer Node.js compatível com Vite 7 (Node 20.19+ ou 22.12+), Java 21 e a API rodando em `http://127.0.0.1:8080`.

1. Copie `.env.example` para `.env.local` e preencha as três variáveis `VITE_AUTH0_*` com os dados do mesmo tenant/API usados pelo backend. `VITE_AUTH0_AUDIENCE` deve ser exatamente igual a `AUTH0_AUDIENCE` do backend.
2. Execute `npm ci` e `npm run dev`. O Vite usa a porta 5173 e encaminha `/api` à API local.
3. No Auth0, permita `http://localhost:5173` nas URLs de callback, logout e Web Origins da aplicação SPA.

Não coloque Client Secret no frontend. Domain, Client ID e Audience são valores públicos de configuração, mas devem ser os corretos do tenant.

## Deploy automático na Vercel

1. Envie este repositório `Front-Sub` ao GitHub, na branch `main`.
2. Na Vercel, use **Add New → Project → Import Git Repository** e escolha `Front-Sub`. Root Directory `./`, Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`. O arquivo `vercel.json` já declara estas opções. Depois de conectar o Git, novos pushes na `main` fazem deploy automaticamente.
3. Em **Settings → Environment Variables**, configure:

   | Nome | Valor |
   | --- | --- |
   | `VITE_AUTH0_DOMAIN` | Domain do tenant, sem `https://`, por exemplo `seu-tenant.us.auth0.com` |
   | `VITE_AUTH0_CLIENT_ID` | Client ID da aplicação Auth0 do tipo Single Page Application |
   | `VITE_AUTH0_AUDIENCE` | Identifier da API Auth0, exatamente igual ao backend |
   | `API_ORIGIN` | Origem pública da EC2, por exemplo `http://IP-PUBLICO`, sem `/artigos` |

   Configure essas variáveis em **Production**. Para testar previews, configure também em **Preview** e cadastre as URLs usadas no Auth0. Após alterar variáveis de build, faça um novo deploy.
4. A Vercel fornecerá um endereço `https://...vercel.app`. Coloque esse endereço completo em **Allowed Callback URLs**, **Allowed Logout URLs** e **Allowed Web Origins** da aplicação SPA no Auth0. Use o mesmo endereço em `FRONTEND_ORIGIN` no backend.

As funções em `api/` recebem `/api/artigos` e `/api/artigos/{id}` no domínio da Vercel e encaminham à EC2. Não é necessário criar domínio próprio nem regra de rewrite. `API_ORIGIN` é usada no servidor da Vercel e não entra no JavaScript enviado ao navegador.

**Limitação de transporte:** se `API_ORIGIN` usar `http://`, o salto entre a função Vercel e a EC2 trafega sem TLS, inclusive o token de acesso. Para uso real além da demonstração, forneça à EC2 uma origem HTTPS confiável (por exemplo, um endpoint gerenciado da AWS) e troque `API_ORIGIN` para `https://...`.

## Conferência

- `https://SEU-PROJETO.vercel.app/`: carrega o frontend.
- `https://SEU-PROJETO.vercel.app/api/artigos`: responde **401** sem token quando a API está acessível; **503** indica `API_ORIGIN` ausente ou inválida; **502** indica falha de conexão com a EC2.
- Usuário com `read:artigos`: vê os artigos. Administrador com `create:artigos` e `delete:artigos`: pode publicar e excluir.

O backend exige uma Post Login Action que inclua a claim `<audience>/email` no access token. Veja o README do repositório `Prova-Final`. O botão de entrar só funcionará após a aplicação SPA, a API e as URLs autorizadas serem configuradas no Auth0.
