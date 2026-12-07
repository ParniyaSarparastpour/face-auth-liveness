const API_URL = import.meta.env.VITE_API_URL ?? '';



async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the server.'), { code: 'network' });
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {


    const code = data?.code ?? (response.status >= 500 ? 'network' : 'invalid_request');
    throw Object.assign(new Error(data?.error ?? `Server error (${response.status})`), { code });
  }
  return data;
}

export const api = {
  enroll: (userId, embeddings, consent, passiveScore) =>
    request('POST', '/enroll', { userId, embeddings, consent, passiveScore }),
  challenge: (userId, method = 'voice') =>
    request('POST', '/challenge', { userId, method }),
  verify: (userId, embeddings, clientTimeMs, passiveScore, active, evaluation) =>
    request('POST', '/verify', { userId, embeddings, clientTimeMs, passiveScore, active, evaluation }),
  deleteUser: (userId) => request('DELETE', `/users/${encodeURIComponent(userId)}`),
};