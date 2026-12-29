import './support/mocks';
import './support/router';
import { act, screen, userEvent } from '@testing-library/react-native';
import { useEffect, type ReactElement } from 'react';
import * as services from '@/api/services';
import type { PendingCollection } from '@/api/types';
import { BeachForm } from '@/components/BeachForm';
import { CampaignFilters, NO_FILTERS } from '@/components/CampaignFilters';
import { CampaignListCard } from '@/components/CampaignCards';
import { CampaignSheet } from '@/components/CampaignSheet';
import { DayCard } from '@/components/DayCard';
import { MonthCalendar } from '@/components/MonthCalendar';
import { PendingCollectionCard } from '@/components/PendingCollectionCard';
import { PersonRow } from '@/components/PersonRow';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useTray } from '@/components/Tray';
import { Chip, ErrorState, Field, IconButton, Notice, SearchBar } from '@/components/ui';
import { expectAllTappablesNamed } from './support/accessibility';
import { beach, listItem, listItemOf, page, pin, publicCampaign, registration, today, volunteer } from './support/data';
import { freezeClock, renderApp, signInAs, wait } from './support/render';

// Tudo o que se toca tem de dizer ao leitor de ecrã o que é e como se chama.

const user = userEvent.setup();
const nothing = () => {};
const press = async (name: string) => {
  await user.press(screen.getByRole('button', { name }));
  await wait();
};

beforeEach(() => {
  freezeClock();
  signInAs(volunteer);
  const mine = today();
  jest.mocked(services.getPublicCampaign).mockResolvedValue(publicCampaign());
  jest.mocked(services.getCampaign).mockResolvedValue(mine);
  jest.mocked(services.listCampaigns).mockResolvedValue(page([listItemOf(mine)]));
});

const pendingItem: PendingCollection = {
  id: 'w1', userId: 'u1', campaignId: 'c1', campaignTitle: 'Limpeza de março', beachId: 'p1', beachName: 'Praia de Matosinhos', wasteId: 'v1', wasteName: 'Vidro', unitQuantity: 1, actualWeightKg: 2, createdAt: '2027-03-10T09:00:00.000Z', error: null,
};

it.each<[string, ReactElement, string[]]>([
  ['calendário', <MonthCalendar key="a" value="" onChange={nothing} />, ['Mês anterior', 'Mês seguinte', 'Quarta-feira, 10 de março']],
  ['pessoa inscrita', <PersonRow key="b" campaignId="c1" registration={registration()} manage />, ['Marcar', 'Retirar Tomás Pinto']],
  ['cartão de campanha', <CampaignListCard key="c" item={listItem()} />, ['Limpeza de março, Daqui a 10 dias, Praia de Matosinhos, Inscrições abertas']],
  ['cartão do dia', <DayCard key="d" pins={[]} onSelectBeach={nothing} />, ['Esconder o meu QR']],
  ['folha da campanha', <CampaignSheet key="e" pin={pin()} campaignId="c1" registered={false} onOpenCampaign={nothing} onClose={nothing} />, ['Ver mais', 'Inscrever-me']],
  ['formulário de praia', <BeachForm key="f" title="Praia" beach={beach()} submitLabel="Guardar" doneLabel="Guardado" onSubmit={async () => {}} />, ['Voltar', 'Nome', 'Distrito: Porto', 'Concelho: Matosinhos', 'Latitude', 'Longitude', 'Guardar']],
  ['filtros', <CampaignFilters key="g" open onClose={nothing} value={NO_FILTERS} onChange={nothing} beaches={[beach()]} resultLabel="Ver 3 limpezas" />, ['Só as minhas', 'Data', 'Distrito', 'Praia', 'Ver 3 limpezas', 'Limpar filtros']],
  ['peso por enviar', <PendingCollectionCard key="h" item={pendingItem} />, ['Apagar peso por enviar']],
  ['separadores', <SegmentedTabs key="i" tabs={[{ key: 'a', label: 'Próximas' }]} selected="a" onSelect={nothing} />, ['Próximas']],
  ['pesquisa', <SearchBar key="j" value="mar" onChangeText={nothing} placeholder="Procurar praia" />, ['Procurar praia', 'Limpar pesquisa']],
  ['palavra-passe', <Field key="k" label="Palavra-passe" secureTextEntry />, ['Palavra-passe', 'Mostrar palavra-passe']],
  ['opção', <Chip key="l" label="Luvas" selected onPress={nothing} />, ['Luvas']],
  ['botão só com ícone', <IconButton key="m" icon="x" label="Fechar" onPress={nothing} />, ['Fechar']],
  ['aviso que se toca', <Notice key="n" onPress={nothing}>Tens pesos por enviar.</Notice>, ['Tens pesos por enviar.']],
  ['erro', <ErrorState key="o" error={new Error()} onRetry={nothing} />, ['Tentar outra vez']],
])('%s', async (_name, element, expected) => {
  await renderApp(element);
  await wait(10);
  expect(expectAllTappablesNamed()).toEqual(expect.arrayContaining(expected));
});

it('folha da campanha aberta', async () => {
  await renderApp(<CampaignSheet pin={pin({ otherCampaigns: [{ campaignId: 'c2', title: 'Limpeza de abril', startDate: '2027-04-03', meetingTime: null }] })} campaignId="c1" registered onOpenCampaign={nothing} onClose={nothing} />);
  await wait(10);
  await press('Ver mais');
  expect(expectAllTappablesNamed()).toEqual(expect.arrayContaining(['Ver menos', 'Fechar', 'Página da campanha', 'Limpeza de abril', 'O meu QR']));
});

it('segundo nível dos filtros', async () => {
  await renderApp(<CampaignFilters open onClose={nothing} value={NO_FILTERS} onChange={nothing} beaches={[beach()]} resultLabel="Ver 3 limpezas" />);
  await press('Distrito');
  expectAllTappablesNamed();
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  expect(screen.getByRole('radio', { name: 'Porto' })).toBeOnTheScreen();
});

type Tray = ReturnType<typeof useTray>;
function Open({ open }: { open: (tray: Tray) => void }) {
  const tray = useTray();
  useEffect(() => open(tray), [tray, open]);
  return null;
}

it.each<[string, (tray: Tray) => void, string]>([
  ['pergunta', (tray) => void tray.ask({ title: 'Sair?', confirmLabel: 'Sair' }), 'Sair'],
  ['lista', (tray) => tray.choose({ title: 'Cor', choices: [{ key: 'a', label: 'Azul' }], selected: 'a', onSelect: nothing }), 'Fechar'],
  ['erro', (tray) => tray.error(new Error()), 'Fechar'],
])('painel: %s', async (_name, open, expected) => {
  await renderApp(<Open open={open} />);
  await act(async () => {});
  expect(expectAllTappablesNamed()).toContain(expected);
});
