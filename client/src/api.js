const API_URL = import.meta.env.VITE_API_URL ?? '';

async function request(method, path, body) {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error ?? `Server error (${response.status})`);
  }
  return data;
}

export const api = {
  enroll: (userId, embeddings, consent, passiveScore) =>
    request('POST', '/enroll', { userId, embeddings, consent, passiveScore }),
  challenge: (userId) => request('POST', '/challenge', { userId }),
  verify: (userId, embeddings, clientTimeMs, passiveScore, active) =>
    request('POST', '/verify', { userId, embeddings, clientTimeMs, passiveScore, active }),
  deleteUser: (userId) => request('DELETE', `/users/${encodeURIComponent(userId)}`),
};