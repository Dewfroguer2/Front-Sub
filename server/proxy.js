function sendError(response, status, message) {
  response.status(status).json({ message });
}

export async function proxyArticle(request, response, path, allowedMethods) {
  response.setHeader('Cache-Control', 'no-store');
  if (!allowedMethods.includes(request.method)) {
    response.setHeader('Allow', allowedMethods.join(', '));
    return sendError(response, 405, 'Método não permitido.');
  }

  let origin;
  try {
    origin = new URL(process.env.API_ORIGIN);
    if (!['http:', 'https:'].includes(origin.protocol)
        || origin.pathname !== '/' || origin.search || origin.hash
        || origin.username || origin.password) throw new Error('Invalid origin');
  } catch {
    return sendError(response, 503, 'Serviço indisponível.');
  }

  const headers = {};
  if (request.headers.authorization) headers.Authorization = request.headers.authorization;
  let body;
  if (request.method === 'POST') {
    body = JSON.stringify(request.body ?? {});
    if (Buffer.byteLength(body) > 16000) return sendError(response, 413, 'Conteúdo muito grande.');
    headers['Content-Type'] = 'application/json';
  }

  try {
    const upstream = await fetch(new URL(path, origin), {
      method: request.method,
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (upstream.status === 204) return response.status(204).end();
    response.status(upstream.status);
    response.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    return response.send(await upstream.text());
  } catch {
    return sendError(response, 502, 'Serviço indisponível.');
  }
}
