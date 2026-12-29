import { button, cutApi, drag, edit, field, heading, settledY, text } from '../visitante/helpers';
import { expect, PASSWORD, test } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

test.describe('Perfil', () => {
  test('mostra os números e os atalhos de voluntário', async ({ as }) => {
    const page = await as('voluntario', '/profile');
    await expect(heading(page, 'Perfil')).toBeVisible();
    await expect(text(page, 'em grupo')).toBeVisible();
    await expect(page.getByText(/^Voluntário desde \d{4}$/)).toBeVisible();
    for (const label of ['Email', 'Telefone', 'Data de nascimento']) await expect(text(page, label)).toBeVisible();
    for (const name of ['Grupo ou entidade', 'Números da Mariva', 'Pesos por enviar']) await expect(button(page, name)).toHaveCount(0);
    await button(page, 'Os meus bilhetes').click();
    await expect(text(page, 'O teu bilhete')).toBeVisible();
  });

  test('sem data de nascimento, avisa e leva a preenchê-la', async ({ as }) => {
    const page = await as('semdata', '/profile');
    await button(page, 'Falta a data de nascimento').click();
    await expect(heading(page, 'Editar perfil')).toBeVisible();
    await expect(field(page, 'Data de nascimento')).toHaveValue('');
  });

  test('a barra muda de separador', async ({ as }) => {
    const page = await as('voluntario');
    for (const [tab, title] of [['Limpezas', 'Limpezas'], ['Impacto', 'O teu impacto'], ['Perfil', 'Perfil'], ['Praias', 'Praias']]) {
      await page.getByRole('tab', { name: tab }).click();
      await expect(heading(page, title)).toBeVisible();
    }
    await expect(page.getByRole('tab')).toHaveCount(4);
  });

  test('terminar sessão pede confirmação e volta ao mapa sem barra', async ({ as }) => {
    const page = await as('semdata', '/profile');
    await button(page, 'Terminar sessão').click();
    await expect(heading(page, 'Terminar sessão?')).toBeVisible();
    await button(page, 'Ficar').click();
    await expect(heading(page, 'Terminar sessão?')).toHaveCount(0);
    await expect(heading(page, 'Perfil')).toBeVisible();
    await button(page, 'Terminar sessão').click();
    await expect(heading(page, 'Terminar sessão?')).toBeVisible();
    await button(page, 'Terminar sessão').click();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(button(page, 'Entrar')).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await page.reload();
    await expect(button(page, 'Entrar')).toBeVisible();
  });

  test('a confirmação fecha a arrastar, sem terminar a sessão', async ({ as }) => {
    const page = await as('novo', '/profile');
    await button(page, 'Terminar sessão').click();
    await drag(page, await settledY(heading(page, 'Terminar sessão?')), 160);
    await expect(heading(page, 'Terminar sessão?')).toHaveCount(0);
    await expect(heading(page, 'Perfil')).toBeVisible();
  });
});

test.describe('Editar perfil', () => {
  test('guarda, confirma no botão e o perfil muda', async ({ newAccount }) => {
    const person = await newAccount('Ana Antes');
    const page = await person.open('/profile');
    await button(page, 'Editar perfil').click();
    await expect(field(page, 'Nome')).toHaveValue('Ana Antes');
    await expect(field(page, 'Data de nascimento')).toHaveValue('1998-05-14');
    await field(page, 'Nome').fill('Ana Depois');
    await field(page, 'Telefone').fill('912 345 678');
    await field(page, 'Data de nascimento').fill('1997-02-03');
    await button(page, 'Guardar').click();
    await expect(button(page, 'Guardado')).toBeVisible();
    await expect(heading(page, 'Perfil')).toBeVisible();
    await expect(text(page, 'Ana Depois')).toBeVisible();
    const { body } = await person.api('GET', '/users/me');
    expect(body).toMatchObject({ name: 'Ana Depois', phone: '912345678', birthDate: '1997-02-03' });
  });

  test('cada campo explica o erro e a página não fecha', async ({ as }) => {
    const page = await as('novo', '/profile/edit');
    await field(page, 'Nome').fill('');
    await field(page, 'Email').fill('sem-arroba');
    await field(page, 'Telefone').fill('123');
    await field(page, 'Data de nascimento').fill(`${new Date().getFullYear() - 13}-05-14`);
    await button(page, 'Guardar').click();
    for (const message of ['Escreve o teu nome.', 'Email inválido.', 'O número tem de ter 9 algarismos.', 'Ainda não tens 16 anos.']) await expect(text(page, message)).toBeVisible();
    await expect(heading(page, 'Editar perfil')).toBeVisible();
  });

  test('uma data de nascimento impossível explica o erro em português', async ({ as }) => {
    const page = await as('novo', '/profile/edit');
    await field(page, 'Data de nascimento').fill('2999-01-01');
    await button(page, 'Guardar').click();
    await expect(text(page, 'Data de nascimento inválida.')).toBeVisible();
  });

  test('um email de outra pessoa mostra o erro no campo', async ({ as }) => {
    const page = await as('novo', '/profile/edit');
    await field(page, 'Email').fill('amanha@demo.pt');
    await button(page, 'Guardar').click();
    await expect(text(page, 'Esse email já está a ser usado.')).toBeVisible();
    await expect(heading(page, 'Editar perfil')).toBeVisible();
  });

  test('sem ligação, não diz que guardou', async ({ as }) => {
    const page = await as('novo', '/profile/edit');
    await expect(heading(page, 'Editar perfil')).toBeVisible();
    await cutApi(page, /users\/me/);
    await button(page, 'Guardar').click();
    await expect(page.getByText(/Verifica a tua ligação à internet/)).toBeVisible();
    await expect(button(page, 'Guardado')).toHaveCount(0);
  });
});

test.describe('Palavra-passe', () => {
  test('valida os três campos', async ({ as }) => {
    const page = await as('novo', '/profile/password');
    await button(page, 'Guardar').click();
    await expect(text(page, 'Indica a palavra-passe atual.')).toBeVisible();
    await expect(text(page, 'A nova palavra-passe deve ter pelo menos 8 caracteres.')).toBeVisible();
    await field(page, 'Palavra-passe atual').fill('qualquer-uma');
    await field(page, 'Nova palavra-passe').fill('nova-palavra-1');
    await field(page, 'Repete a nova palavra-passe').fill('outra-palavra-1');
    await button(page, 'Guardar').click();
    await expect(text(page, 'As palavras-passe não coincidem.')).toBeVisible();
  });

  test('com a atual errada, o erro fica no campo', async ({ as }) => {
    const page = await as('novo', '/profile/password');
    await field(page, 'Palavra-passe atual').fill('errada-errada');
    await field(page, 'Nova palavra-passe').fill('nova-palavra-1');
    await field(page, 'Repete a nova palavra-passe').fill('nova-palavra-1');
    await button(page, 'Guardar').click();
    await expect(text(page, 'A palavra-passe atual não está correta.')).toBeVisible();
    await expect(heading(page, 'Alterar palavra-passe')).toBeVisible();
  });

  test('muda a palavra-passe e só a nova serve para eliminar a conta', async ({ newAccount, api }) => {
    const person = await newAccount('Rui Saída');
    const page = await person.open('/profile/password');
    await field(page, 'Palavra-passe atual').fill(PASSWORD);
    await field(page, 'Nova palavra-passe').fill('nova-palavra-1');
    await field(page, 'Repete a nova palavra-passe').fill('nova-palavra-1');
    await button(page, 'Guardar').click();
    await expect(button(page, 'Palavra-passe alterada')).toBeVisible();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(page.getByRole('tablist')).toBeVisible();

    await page.goto('/profile/edit');
    await button(page, 'Eliminar conta').click();
    await expect(heading(page, 'Eliminar a tua conta?')).toBeVisible();
    await button(page, 'Eliminar conta').click();
    await expect(text(page, 'Escreve a tua palavra-passe.')).toBeVisible();
    await field(page, 'Palavra-passe').fill(PASSWORD);
    await button(page, 'Eliminar conta').click();
    await expect(text(page, 'A palavra-passe não está certa.')).toBeVisible();
    await field(page, 'Palavra-passe').fill('nova-palavra-1');
    await button(page, 'Eliminar conta').click();
    await expect(button(page, 'Conta eliminada')).toBeVisible();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(button(page, 'Entrar')).toBeVisible();
    const { body } = await api('admin', 'GET', `/users?q=${encodeURIComponent(person.email)}`);
    expect(body.data).toHaveLength(0);
  });

  test('"Manter conta" volta atrás', async ({ as }) => {
    const page = await as('novo', '/profile/edit');
    await button(page, 'Eliminar conta').click();
    await button(page, 'Manter conta').click();
    await expect(heading(page, 'Editar perfil')).toBeVisible();
  });
});

test.describe('Avisos', () => {
  test('guarda cada opção e, no browser, diz que estão desligados', async ({ as }) => {
    const page = await as('novo', '/profile/reminders');
    const news = page.getByRole('switch', { name: 'Novas limpezas' });
    await expect(page.getByRole('switch', { name: 'Na véspera' })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Se algo mudar' })).toBeChecked();
    await expect(news).not.toBeChecked();
    await expect(text(page, 'Os avisos estão desligados no telemóvel')).toBeVisible();
    await news.click();
    await expect(news).toBeChecked();
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Novas limpezas' })).toBeChecked();
  });
});

test.describe('Quero organizar limpezas', () => {
  test('explica o que falta, envia e fica a ser visto', async ({ newAccount, api }) => {
    const person = await newAccount('Olga Pedido');
    const page = await person.open('/profile');
    await button(page, 'Quero organizar limpezas').click();
    await button(page, 'Enviar pedido').click();
    for (const message of ['Escreve o nome do grupo ou entidade.', 'Escreve o concelho.', 'Conta-nos porque queres organizar.']) await expect(text(page, message)).toBeVisible();
    await field(page, 'Grupo ou entidade').fill('Grupo do Teste');
    await field(page, 'Concelho').fill('Espinho');
    await field(page, 'Porque queres organizar?').fill('Já juntamos vizinhos todos os meses.');
    await button(page, 'Enviar pedido').click();
    await expect(text(page, 'O teu pedido está a ser visto')).toBeVisible();
    await expect(page.getByText(/com Grupo do Teste, em Espinho/)).toBeVisible();
    await button(page, 'Voltar ao perfil').click();
    await expect(heading(page, 'Perfil')).toBeVisible();
    await expect(button(page, 'Quero organizar limpezas')).toContainText('O teu pedido está a ser visto');
    const { body } = await api('admin', 'GET', '/organizer-requests?status=pending&pageSize=50');
    const request = body.data.find((r: any) => r.groupName === 'Grupo do Teste');
    expect(request).toBeTruthy();
    // Não deixa pedidos a mais para os testes de quem administra.
    await api('admin', 'PATCH', `/organizer-requests/${request.id}`, { status: 'refused' });
  });

  test('um pedido à espera não deixa enviar outro', async ({ as }) => {
    const page = await as('pedido', '/profile/organize');
    await edit(page, /organizer-requests\/me/, (body) => (body.request = { ...body.request, status: 'pending' }));
    await page.reload();
    await expect(text(page, 'O teu pedido está a ser visto')).toBeVisible();
    await expect(button(page, 'Enviar pedido')).toHaveCount(0);
  });

  test('recusado, explica e permite pedir outra vez', async ({ as }) => {
    const page = await as('recusado', '/profile/organize');
    await expect(text(page, 'O pedido anterior não foi aprovado. Podes enviar outro.')).toBeVisible();
    await expect(button(page, 'Enviar pedido')).toBeVisible();
  });

  test('aprovado, diz que já pode organizar', async ({ as }) => {
    const page = await as('recusado', '/profile/organize');
    await expect(button(page, 'Enviar pedido')).toBeVisible();
    await edit(page, /organizer-requests\/me/, (body) => (body.request.status = 'approved'));
    await page.reload();
    await expect(text(page, 'Já podes organizar')).toBeVisible();
    await expect(button(page, 'Atualizar a conta')).toBeVisible();
  });
});

const ONLY_MANAGERS = ['/dashboard', '/people', '/requests', '/numbers', '/campaign/new', '/beach/new', '/profile/entity'];
for (const path of ONLY_MANAGERS) {
  test(`uma conta de voluntário não abre ${path}`, async ({ as }) => {
    const page = await as('novo', path);
    await expect(page.getByRole('tablist')).toBeVisible();
    await expect(heading(page, /^(Praias|Limpezas)$/)).toBeVisible();
  });
}
