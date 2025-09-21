import axios from 'axios';

// Always call the API via /api; Netlify will redirect to the serverless function per netlify.toml
const instance = axios.create({ baseURL: '/api' });

function setToken(token) {
  instance.defaults.headers.common['Authorization'] = token ? `Bearer ${token}` : '';
}

export default {
  get: (url, config) => instance.get(url, config),
  post: (url, data, config) => instance.post(url, data, config),
  put: (url, data, config) => instance.put(url, data, config),
  delete: (url, config) => instance.delete(url, config),
  setToken,
};
