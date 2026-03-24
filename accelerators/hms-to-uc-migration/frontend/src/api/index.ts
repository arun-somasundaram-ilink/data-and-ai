import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' }
});

export const testHMSConnection = (data: { host: string; warehouse_id: string; token: string }) =>
  api.post('/connection/hms/test', data).then(r => r.data);

export const testUCConnection = (data: { workspace_url: string; token: string }) =>
  api.post('/connection/uc/test', data).then(r => r.data);

export const scanHMSAssets = (data: { host: string; warehouse_id: string; token: string }) =>
  api.post('/discovery/scan', data).then(r => r.data);

export const listUCCatalogs = (data: { workspace_url: string; token: string }) =>
  api.post('/uc/catalogs/list', data).then(r => r.data);

export const createUCCatalog = (data: { workspace_url: string; token: string; catalog_name: string }) =>
  api.post('/uc/catalogs/create', data).then(r => r.data);

export default api;
