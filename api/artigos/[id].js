import { proxyArticle } from '../../server/proxy.js';

export default function handler(request, response) {
  const id = request.query.id;
  if (typeof id !== 'string' || !/^\d+$/.test(id)) {
    return response.status(400).json({ message: 'Identificador inválido.' });
  }
  return proxyArticle(request, response, `/artigos/${id}`, ['DELETE']);
}
