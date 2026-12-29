import path from 'node:path';

// Base de dados e portas só dos testes: nunca as de desenvolvimento.
export const DB_NAME = process.env.E2E_DB ?? 'limpeza_praias_e2e';
export const API_PORT = Number(process.env.E2E_API_PORT ?? 3110);
export const APP_PORT = Number(process.env.E2E_APP_PORT ?? 3210);
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const APP_URL = `http://127.0.0.1:${APP_PORT}`;
export const TMP = path.join(__dirname, '.tmp');
export const TOKENS = path.join(TMP, `tokens-${API_PORT}.json`);

// Contas de demonstração do seed (o nome antes de @demo.pt).
export const ACCOUNTS = ['admin', 'organizador', 'organizador2', 'voluntario', 'amanha', 'resultado', 'novo', 'falta', 'cancelada', 'pedido', 'recusado', 'menor', 'semdata'] as const;
export type Account = (typeof ACCOUNTS)[number];
