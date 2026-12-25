export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function resolveAssetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getHealth: () => request('/api/health'),

  getTestSuite: (category) => {
    const q = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
    return request(`/api/test-suite${q}`);
  },
  addPrompt: (payload) =>
    request('/api/test-suite/prompts', { method: 'POST', body: JSON.stringify(payload) }),
  deletePrompt: (id) =>
    request(`/api/test-suite/prompts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  generatePrompts: (payload) =>
    request('/api/test-suite/generate', { method: 'POST', body: JSON.stringify(payload) }),

  listRuns: () => request('/api/runs'),
  getRun: (runId) => request(`/api/runs/${encodeURIComponent(runId)}`),
  createRun: (payload) =>
    request('/api/runs', { method: 'POST', body: JSON.stringify(payload) }),
  deleteRun: (runId) =>
    request(`/api/runs/${encodeURIComponent(runId)}`, { method: 'DELETE' }),

  updateResult: (resultId, payload) =>
    request(`/api/results/${encodeURIComponent(resultId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  generateReport: (runId) =>
    request(`/api/runs/${encodeURIComponent(runId)}/report`, { method: 'POST' }),
  exportRun: (runId) => request(`/api/runs/${encodeURIComponent(runId)}/export`),
};
