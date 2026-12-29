import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { TOKENS } from '../env';
import { expect, test } from '../fixtures';
import { button, campaignId, cutApi, field, heading, mock, openSheet, text } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

// A API aceita 20 entradas e 10 registos em 15 minutos: só os testes marcados chegam mesmo a entrar.
const seedPassword = () => {
  const file = path.join(__dirname, '..', '..', '..', 'api', '.env');
  const line = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').match(/^\s*SEED_DEFAULT_PASSWORD\s*=\s*(.*)$/m) : null;
  return process.env.SEED_DEFAULT_PASSWORD ?? (line?.[1].trim().replace(/^(['"])(.*)\1$/, '$2') || 'Demo2026!');
};
const newEmail = () => `e2e-${randomUUID().slice(0, 8)}@demo.pt`;
const LECA = 'Limpeza em Leça da Palmeira';

async function signIn(page: Page, email: string, password: string) {
  await field(page, 'Email').fill(email);
  await field(page, 'Palavra-passe').fill(password);
  await button(page, 'Entrar').click();
}

// Preenche os passos até ao indicado, que fica no ecrã.
async function registerUntil(page: Page, step: 2 | 3 | 4, { email = 'ines@email.pt', birth = '2004-05-14' } = {}) {
  await field(page, 'Nome').fill('Inês Carvalho');
  await button(page, 'Continuar').click();
  await expect(heading(page, 'Qual é o teu email?')).toBeVisible();
  if (step === 2) return;
  await field(page, 'Email').fill(email);
  await button(page, 'Continuar').click();
  await expect(heading(page, 'Quando nasceste?')).toBeVisible();
  if (step === 3) return;
  await field(page, 'Data de nascimento').fill(birth);
  await button(page, 'Continuar').click();
  await expect(heading(page, 'Cria a palavra-passe')).toBeVisible();
}

test.describe('Entrar', () => {
  test('sem preencher, cada campo diz o que falta', async ({ page }) => {
    await page.goto('/');
    await button(page, 'Entrar').click();
    await expect(heading(page, 'Entrar')).toBeVisible();
    await button(page, 'Entrar').click();
    await expect(text(page, 'Indica o email.')).toBeVisible();
    await expect(text(page, 'Indica a palavra-passe.')).toBeVisible();
  });

  test('com a palavra-passe errada, explica e não apaga o email', async ({ page }) => {
    await page.goto('/login');
    await signIn(page, 'resultado@demo.pt', 'esta-nao-e-1');
    await expect(page.getByText(/incorret|inválidas|não estão certos/i)).toBeVisible();
    await expect(field(page, 'Email')).toHaveValue('resultado@demo.pt');
  });

  test('uma conta bloqueada não entra e vê o motivo', async ({ page }) => {
    await page.goto('/login');
    await signIn(page, 'bloqueado@demo.pt', seedPassword());
    await expect(page.getByText(/Faltaste a 3 limpezas sem avisar/)).toBeVisible();
    await expect(heading(page, 'Entrar')).toBeVisible();
  });

  test('sem ligação, explica e não apaga o que se escreveu', async ({ page }) => {
    await page.goto('/login');
    await cutApi(page, /sessions/);
    await signIn(page, 'resultado@demo.pt', 'qualquer-coisa');
    await expect(page.getByText(/Verifica a tua ligação à internet/)).toBeVisible();
    await expect(field(page, 'Palavra-passe')).toHaveValue('qualquer-coisa');
  });

  test('mostra e esconde a palavra-passe', async ({ page }) => {
    await page.goto('/login');
    await field(page, 'Palavra-passe').fill('segredo');
    await expect(field(page, 'Palavra-passe')).toHaveAttribute('type', 'password');
    await button(page, 'Mostrar palavra-passe').click();
    await expect(field(page, 'Palavra-passe')).not.toHaveAttribute('type', 'password');
    await button(page, 'Esconder palavra-passe').click();
    await expect(field(page, 'Palavra-passe')).toHaveAttribute('type', 'password');
  });

  test('com os dados certos, entra e volta ao mapa com a barra', async ({ page }) => {
    await page.goto('/');
    await button(page, 'Entrar').click();
    await signIn(page, 'novo@demo.pt', seedPassword());
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(page.getByRole('tablist')).toBeVisible();
    await expect(button(page, 'Entrar')).toHaveCount(0);
  });

  test('quem já tem conta volta à limpeza onde estava', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, 'Praia de Leça da Palmeira', LECA);
    await button(page, 'Inscrever-me').click();
    await expect(heading(page, 'Como te chamas?')).toBeVisible();
    await button(page, 'Já tenho conta').click();
    await signIn(page, 'novo@demo.pt', seedPassword());
    await expect(page).toHaveURL(new RegExp(`/campaign/${campaignId('leca')}`));
    await expect(heading(page, LECA)).toBeVisible();
    await expect(button(page, 'Inscrever-me')).toBeVisible();
  });

  test('liga a recuperar a palavra-passe, com o email já escrito, e a criar conta', async ({ page }) => {
    await page.goto('/login');
    await field(page, 'Email').fill('ines@email.pt');
    await button(page, 'Esqueci-me da palavra-passe').click();
    await expect(heading(page, 'Recuperar palavra-passe')).toBeVisible();
    await expect(field(page, 'Email')).toHaveValue('ines@email.pt');
    await button(page, 'Voltar').click();
    await button(page, 'Criar conta').click();
    await expect(heading(page, 'Como te chamas?')).toBeVisible();
  });
});

test.describe('Criar conta', () => {
  test('em 4 passos, entra logo a seguir', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 4, { email: newEmail() });
    await field(page, 'Palavra-passe').fill('areal-limpo-1');
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-1');
    await button(page, 'Criar conta').click();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(page.getByRole('tablist')).toBeVisible();
    await expect(button(page, 'Entrar')).toHaveCount(0);
  });

  test('a partir de uma limpeza, fica logo inscrita', async ({ page, api }) => {
    await page.goto('/');
    await openSheet(page, 'Praia de Leça da Palmeira', LECA);
    await button(page, 'Inscrever-me').click();
    await registerUntil(page, 4, { email: newEmail() });
    await field(page, 'Palavra-passe').fill('areal-limpo-1');
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-1');
    await button(page, 'Criar conta e inscrever-me').click();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
    await expect(text(page, LECA)).toBeVisible();
    await expect(page.getByLabel('Código QR de presença').filter({ visible: true })).toBeVisible();
    await button(page, 'Voltar ao mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
    const { body } = await api('organizador', 'GET', `/campaigns/${campaignId('leca')}/registrations?pageSize=50`);
    expect(JSON.stringify(body)).toContain('Inês Carvalho');
  });

  test('um email já usado sugere entrar com ele', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 4, { email: 'novo@demo.pt' });
    await field(page, 'Palavra-passe').fill('areal-limpo-1');
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-1');
    await button(page, 'Criar conta').click();
    await expect(heading(page, 'Qual é o teu email?')).toBeVisible();
    await expect(text(page, 'Já existe uma conta com este email.')).toBeVisible();
    await button(page, 'Entrar com este email').click();
    await expect(heading(page, 'Entrar')).toBeVisible();
    await expect(field(page, 'Email')).toHaveValue('novo@demo.pt');
  });

  test('cada passo explica o que falta', async ({ page }) => {
    await page.goto('/register');
    await button(page, 'Continuar').click();
    await expect(text(page, 'Escreve o teu nome.')).toBeVisible();
    await registerUntil(page, 2);
    await field(page, 'Email').fill('ines.carvalho');
    await button(page, 'Continuar').click();
    await expect(text(page, 'Email inválido.')).toBeVisible();
    await field(page, 'Email').fill('ines@email.pt');
    await button(page, 'Continuar').click();
    await expect(heading(page, 'Quando nasceste?')).toBeVisible();
    await button(page, 'Continuar').click();
    await expect(text(page, 'Escolhe a data de nascimento.')).toBeVisible();
    await field(page, 'Data de nascimento').fill('2004-05-14');
    await button(page, 'Continuar').click();
    await field(page, 'Palavra-passe').fill('abc');
    await button(page, 'Criar conta').click();
    await expect(text(page, 'A palavra-passe deve ter pelo menos 8 caracteres.')).toBeVisible();
  });

  test('com palavras-passe diferentes, não cria a conta', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 4, { email: newEmail() });
    await field(page, 'Palavra-passe').fill('areal-limpo-1');
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-2');
    await button(page, 'Criar conta').click();
    await expect(text(page, 'As palavras-passe não coincidem.')).toBeVisible();
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-1');
    await button(page, 'Criar conta').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('com menos de 16 anos, explica e volta ao mapa', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 3);
    await field(page, 'Data de nascimento').fill(`${new Date().getFullYear() - 13}-05-14`);
    await button(page, 'Continuar').click();
    await expect(text(page, 'Ainda não tens 16 anos.')).toBeVisible();
    await expect(button(page, 'Continuar')).toHaveCount(0);
    await button(page, 'Voltar ao mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('voltar atrás não apaga o que se escreveu', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 3);
    await button(page, 'Voltar').click();
    await expect(field(page, 'Email')).toHaveValue('ines@email.pt');
    await button(page, 'Voltar').click();
    await expect(field(page, 'Nome')).toHaveValue('Inês Carvalho');
    await button(page, 'Voltar').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('sem ligação, explica no último passo', async ({ page }) => {
    await page.goto('/register');
    await registerUntil(page, 4);
    await cutApi(page, /users/);
    await field(page, 'Palavra-passe').fill('areal-limpo-1');
    await field(page, 'Repete a palavra-passe').fill('areal-limpo-1');
    await button(page, 'Criar conta').click();
    await expect(page.getByText(/Verifica a tua ligação à internet/)).toBeVisible();
    await expect(heading(page, 'Cria a palavra-passe')).toBeVisible();
  });
});

// O código chega por email, fora do alcance do browser: a API só responde de verdade ao pedido e ao código errado.
test.describe('Recuperar palavra-passe', () => {
  test('valida o email antes de enviar', async ({ page }) => {
    await page.goto('/recover');
    await button(page, 'Enviar código').click();
    await expect(text(page, 'Indica o email.')).toBeVisible();
    await field(page, 'Email').fill('ines');
    await button(page, 'Enviar código').click();
    await expect(text(page, 'Email inválido.')).toBeVisible();
  });

  test('um código errado mostra o erro e deixa tentar outra vez', async ({ page }) => {
    await page.goto('/recover');
    await field(page, 'Email').fill('semdata@demo.pt');
    await button(page, 'Enviar código').click();
    await expect(heading(page, 'Vê o teu email')).toBeVisible();
    await expect(page.getByText(/Se semdata@demo\.pt tiver conta/)).toBeVisible();
    await button(page, 'Guardar e entrar').click();
    await expect(text(page, 'O código tem 6 algarismos.')).toBeVisible();
    await expect(text(page, 'A palavra-passe deve ter pelo menos 8 caracteres.')).toBeVisible();
    // 1 possibilidade num milhão de acertar.
    await field(page, 'Código').fill('000000');
    await field(page, 'Nova palavra-passe').fill('nova-palavra-1');
    await button(page, 'Guardar e entrar').click();
    await expect(text(page, 'O código não está certo ou já expirou.')).toBeVisible();
    await expect(field(page, 'Código')).toHaveValue('000000');
  });

  test('não revela se o email tem conta e permite pedir outro código', async ({ page }) => {
    await page.goto('/recover');
    await field(page, 'Email').fill('ninguem@demo.pt');
    await button(page, 'Enviar código').click();
    await expect(heading(page, 'Vê o teu email')).toBeVisible();
    await button(page, 'Enviar outro código').click();
    await expect(text(page, 'Pedido enviado')).toBeVisible();
    await expect(text(page, 'Pedido enviado')).toHaveCount(0);
    await button(page, 'Voltar').click();
    await expect(heading(page, 'Recuperar palavra-passe')).toBeVisible();
  });

  test('com o código certo, guarda e entra', async ({ page }) => {
    const { novo } = JSON.parse(fs.readFileSync(TOKENS, 'utf8'));
    await page.goto('/recover?email=novo@demo.pt');
    await mock(page, /password-resets/, 204, null, 'PATCH');
    await mock(page, /^\/sessions$/, 200, { token: novo }, 'POST');
    await button(page, 'Enviar código').click();
    await field(page, 'Código').fill('123456');
    await field(page, 'Nova palavra-passe').fill('nova-palavra-1');
    await button(page, 'Guardar e entrar').click();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(page.getByRole('tablist')).toBeVisible();
  });
});
