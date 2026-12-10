import { createAuth0Client } from '@auth0/auth0-spa-js';
import './style.css';

const config = {
  domain: import.meta.env.VITE_AUTH0_DOMAIN?.trim(),
  clientId: import.meta.env.VITE_AUTH0_CLIENT_ID?.trim(),
  audience: import.meta.env.VITE_AUTH0_AUDIENCE?.trim(),
};

// Elementos da tela; os textos e campos podem ser adaptados em index.html.
const ui = {
  authButton: document.querySelector('#auth-button'),
  userName: document.querySelector('#user-name'),
  notice: document.querySelector('#notice'),
  articles: document.querySelector('#articles'),
  count: document.querySelector('#count'),
  editor: document.querySelector('#editor'),
  form: document.querySelector('#article-form'),
};

let auth;
let token;
let permissions = [];

function notice(message, error = false) {
  ui.notice.textContent = message;
  ui.notice.classList.toggle('is-error', error);
  ui.notice.hidden = !message;
}

function tokenPermissions(value) {
  try {
    const part = value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)).permissions ?? [];
  } catch {
    return [];
  }
}

function can(permission) {
  return permissions.includes(permission);
}

async function api(path, options = {}) {
  // A Vercel encaminha /api/artigos à API Java; no Vite local, o proxy faz o mesmo.
  const response = await fetch(`/api/artigos${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Sua sessão expirou. Entre novamente.');
    if (response.status === 403) throw new Error('Sua conta não tem permissão para esta ação.');
    if (response.status === 503 || response.status === 502) throw new Error('O serviço de artigos está indisponível no momento.');
    throw new Error('Não foi possível concluir esta ação.');
  }
  return response.status === 204 ? null : response.json();
}

function element(tag, className, value) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value !== undefined) item.textContent = value;
  return item;
}

function articleCard(article) {
  const card = element('article', 'article-card');
  const top = element('div', 'card-top');
  top.append(element('span', 'card-index', `ARTIGO #${String(article.id).padStart(3, '0')}`));
  top.append(element('span', 'priority', `Prioridade ${article.prioridade}`));
  card.append(top);
  card.append(element('h3', '', article.titulos));
  card.append(element('p', 'card-description', article.descricao));
  const bottom = element('div', 'card-bottom');
  bottom.append(element('span', '', article.email || 'Autor'));
  if (can('delete:artigos')) {
    const remove = element('button', 'delete-button', 'Excluir');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Excluir artigo ${article.titulos}`);
    remove.addEventListener('click', async () => {
      if (!window.confirm(`Excluir “${article.titulos}”?`)) return;
      remove.disabled = true;
      try {
        await api(`/${article.id}`, { method: 'DELETE' });
        notice('Artigo excluído.');
        await loadArticles();
      } catch (error) {
        notice(error.message, true);
        remove.disabled = false;
      }
    });
    bottom.append(remove);
  }
  card.append(bottom);
  return card;
}

async function loadArticles() {
  if (!token) {
    ui.articles.replaceChildren(element('p', 'empty-state', 'Entre para visualizar os artigos.'));
    ui.count.textContent = '—';
    return;
  }
  try {
    const articles = await api('');
    articles.sort((a, b) => b.prioridade - a.prioridade || a.id - b.id);
    ui.count.textContent = String(articles.length).padStart(2, '0');
    ui.articles.replaceChildren(...(articles.length
      ? articles.map(articleCard)
      : [element('p', 'empty-state', 'Nenhum artigo publicado ainda.')]));
  } catch (error) {
    ui.articles.replaceChildren();
    ui.count.textContent = '—';
    notice(error.message, true);
  }
}

async function renderSession() {
  const loggedIn = Boolean(auth && await auth.isAuthenticated());
  token = undefined;
  permissions = [];
  if (loggedIn) {
    token = await auth.getTokenSilently();
    // Esta checagem controla a interface; a autorização real ocorre no backend.
    permissions = tokenPermissions(token);
    const user = await auth.getUser();
    ui.userName.textContent = user?.name || user?.email || 'Minha conta';
  } else {
    ui.userName.textContent = '';
  }
  ui.authButton.textContent = loggedIn ? 'Sair' : 'Entrar';
  ui.editor.hidden = !can('create:artigos');
  await loadArticles();
}

async function beginLogin() {
  if (!auth) {
    notice('O acesso ainda não foi configurado. Consulte o responsável pelo projeto.', true);
    return;
  }
  try {
    await auth.loginWithRedirect();
  } catch {
    notice('Não foi possível abrir a página de acesso.', true);
  }
}

ui.authButton.addEventListener('click', async () => {
  if (auth && await auth.isAuthenticated()) {
    await auth.logout({ logoutParams: { returnTo: window.location.origin } });
  } else {
    await beginLogin();
  }
});

ui.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!can('create:artigos')) return;
  const submit = ui.form.querySelector('button[type="submit"]');
  submit.disabled = true;
  const data = new FormData(ui.form);
  try {
    await api('', {
      method: 'POST',
      body: JSON.stringify({
        titulos: data.get('titulos').trim(),
        descricao: data.get('descricao').trim(),
        prioridade: Number(data.get('prioridade')),
      }),
    });
    ui.form.reset();
    notice('Artigo publicado.');
    await loadArticles();
  } catch (error) {
    notice(error.message, true);
  } finally {
    submit.disabled = false;
  }
});

async function start() {
  if (!config.domain || !config.clientId || !config.audience) {
    notice('O acesso ainda não foi configurado para este ambiente.', true);
    await loadArticles();
    return;
  }
  try {
    auth = await createAuth0Client({
      domain: config.domain,
      clientId: config.clientId,
      authorizationParams: {
        audience: config.audience,
        redirect_uri: window.location.origin,
      },
    });
    const params = new URLSearchParams(window.location.search);
    if (params.has('code') && params.has('state')) {
      await auth.handleRedirectCallback();
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.has('error')) {
      window.history.replaceState({}, document.title, window.location.pathname);
      notice('Não foi possível entrar. Tente novamente.', true);
    }
    await renderSession();
  } catch {
    notice('Não foi possível iniciar a sessão. Tente novamente.', true);
    await loadArticles();
  }
}

start();
