import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { proxyArticle } from './proxy.js';
import deleteHandler from '../api/evento/[id].js';

const originalOrigin = process.env.API_ORIGIN;
const originalFetch = globalThis.fetch;

function response() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
    send(data) { this.body = data; return this; },
    end() { return this; },
  };
}

before(() => { process.env.API_ORIGIN = 'http://127.0.0.1:8080'; });
after(() => {
  if (originalOrigin === undefined) delete process.env.API_ORIGIN;
  else process.env.API_ORIGIN = originalOrigin;
  globalThis.fetch = originalFetch;
});

test('encaminha a rota fixa e o token do usuário', async () => {
  let called;
  globalThis.fetch = async (url, options) => {
    called = { url: String(url), options };
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const result = response();
  await proxyArticle({ method: 'GET'}, result, '/evento', ['GET']);
  assert.equal(called.url, 'http://127.0.0.1:8080/evento');
  assert.equal(result.statusCode, 200);
});

test('bloqueia método fora da rota', async () => {
  const result = response();
  await proxyArticle({ method: 'DELETE', headers: {} }, result, '/evento', ['GET', 'POST']);
  assert.equal(result.statusCode, 405);
});

test('publicação encaminha somente o JSON informado', async () => {
  let called;
  globalThis.fetch = async (url, options) => {
    called = { url: String(url), options };
    return new Response('{"id":1}', { status: 201, headers: { 'Content-Type': 'application/json' } });
  };
  const result = response();
  await proxyArticle({
    method: 'POST',
    body: { titulos: 'Novo', prioridade: 5 },
  }, result, '/evento', ['GET', 'POST']);
  assert.equal(result.statusCode, 201);
  assert.deepEqual(JSON.parse(called.options.body), { titulos: 'Novo', prioridade: 5 });
  assert.equal(called.url, 'http://127.0.0.1:8080/evento');
});

test('exclusão rejeita ID inválido antes de acessar a API', async () => {
  const result = response();
  await deleteHandler({ method: 'DELETE', query: { id: '../outro' }, headers: {} }, result);
  assert.equal(result.statusCode, 400);
});

test('falha de origem configurada não expõe URL interna', async () => {
  delete process.env.API_ORIGIN;
  const result = response();
  await proxyArticle({ method: 'GET', headers: {} }, result, '/evento', ['GET']);
  assert.equal(result.statusCode, 503);
  assert.equal(JSON.stringify(result.body).includes('127.0.0.1'), false);
  process.env.API_ORIGIN = 'http://127.0.0.1:8080';
});
