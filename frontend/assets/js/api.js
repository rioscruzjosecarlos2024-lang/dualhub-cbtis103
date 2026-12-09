const API_BASE_URL = '/api';

async function apiFetch(endpoint, options = {}) {
    const token = sessionStorage.getItem('dualhub_token');
    const headers = options.headers || {};

    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.mensaje || data.error || 'Error en la petición');
    }
    return data;
}