import { proxyArticle } from '../server/proxy.js';

export default function handler(request, response) {
  return proxyArticle(request, response, '/artigos', ['GET', 'POST']);
}
