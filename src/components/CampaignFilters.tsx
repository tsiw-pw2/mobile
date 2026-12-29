import { useState } from 'react';
import { StyleSheet, Switch } from 'react-native';
import type { Beach } from '@/api/types';
import { Drawer } from '@/components/Drawer';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { Text } from '@/components/Text';
import { Button, Card, Row } from '@/components/ui';
import { DATE_FILTERS, type DateFilterKey } from '@/lib/dateFilters';
import { districtCodeFromLabel, districtLabel, DISTRICTS } from '@/lib/domain';
import { palette, radius, spacing, type } from '@/lib/theme';

export type CampaignFilterValues = { mine: boolean; dates: DateFilterKey | null; district: string | null; beachId: string | null };

export const NO_FILTERS: CampaignFilterValues = { mine: false, dates: null, district: null, beachId: null };

// Nomes dos filtros ligados, para o botão e para o resumo por cima da lista.
export function filterLabels(value: CampaignFilterValues, beaches?: Beach[]): string[] {
  return [
    value.mine ? 'só as minhas' : null,
    value.dates ? (DATE_FILTERS.find((d) => d.key === value.dates)?.label.toLowerCase() ?? null) : null,
    value.district ? districtLabel(value.district) : null,
    value.beachId ? (beaches?.find((b) => b.id === value.beachId)?.name ?? 'uma praia') : null,
  ].filter((label) => label != null);
}

type Page = 'dates' | 'district' | 'beachId';
type Option = { key: string | null; label: string };

const PAGE_TITLE: Record<Page, string> = { dates: 'Data', district: 'Distrito', beachId: 'Praia' };
// Altura fixa: o painel não muda de tamanho ao entrar numa lista.
const HEIGHT = 500;

type Props = {
  open: boolean;
  onClose: () => void;
  value: CampaignFilterValues;
  onChange: (value: CampaignFilterValues) => void;
  beaches?: Beach[];
  // Texto do botão que fecha, com o número de resultados.
  resultLabel: string;
};

// Filtros da lista de limpezas. Aplicam-se logo; cada lista de opções abre dentro do mesmo painel.
export function CampaignFilters({ open, onClose, value, onChange, beaches, resultLabel }: Props) {
  const [page, setPage] = useState<Page | null>(null);
  const beach = beaches?.find((b) => b.id === value.beachId);

  function options(of: Page): Option[] {
    if (of === 'dates') return [{ key: null, label: 'Qualquer data' }, ...DATE_FILTERS];
    if (of === 'district') {
      // Só os distritos com praias; sem essa lista, mostramos todos.
      const codes = beaches ? new Set(beaches.map((b) => districtCodeFromLabel(b.district))) : null;
      return [{ key: null, label: 'Todos os distritos' }, ...DISTRICTS.filter((d) => !codes || codes.has(d.code)).map((d) => ({ key: d.code, label: d.label }))];
    }
    const list = (beaches ?? []).filter((b) => !value.district || districtCodeFromLabel(b.district) === value.district);
    // Pode haver praias com o mesmo nome: o concelho distingue-as.
    return [{ key: null, label: 'Todas as praias' }, ...list.map((b) => ({ key: b.id, label: `${b.name}, ${b.municipality}` }))];
  }

  function select(of: Page, key: string | null) {
    const next = { ...value, [of]: key };
    // Uma praia de outro distrito nunca daria resultados.
    if (of === 'district' && key && beach && districtCodeFromLabel(beach.district) !== key) next.beachId = null;
    onChange(next);
    setPage(null);
  }

  return (
    <Drawer
      title={page ? PAGE_TITLE[page] : 'Filtros'}
      open={open}
      onClose={() => {
        setPage(null);
        onClose();
      }}
      onBack={page ? () => setPage(null) : undefined}
      height={HEIGHT}
      footer={
        page
          ? undefined
          : (close) => (
              <>
                <Button title={resultLabel} onPress={() => close()} />
                <Button title="Limpar filtros" variant="secondary" onPress={() => onChange(NO_FILTERS)} disabled={filterLabels(value).length === 0} />
              </>
            )
      }
    >
      {() =>
        page ? (
          options(page).map((option) => {
            const active = option.key === value[page];
            return (
              <PressableScale
                key={option.key ?? 'all'}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => select(page, option.key)}
                pressedScale={0.98}
                style={[styles.option, active && { backgroundColor: palette.neutral100 }]}
              >
                <Text style={[type.bodyMedium, { flex: 1 }]}>{option.label}</Text>
                {active ? <Icon name="check" size={20} /> : null}
              </PressableScale>
            );
          })
        ) : (
          <Card style={{ paddingVertical: spacing.sm }}>
            <Row
              icon="user"
              color={palette.sky}
              title="Só as minhas"
              right={
                <Switch
                  value={value.mine}
                  onValueChange={(mine) => onChange({ ...value, mine })}
                  trackColor={{ true: palette.brand600, false: palette.neutral600 }}
                  ios_backgroundColor={palette.neutral600}
                  thumbColor={palette.white}
                  accessibilityLabel="Só as minhas"
                />
              }
            />
            <Row icon="calendar" color={palette.sun} title="Data" detail={DATE_FILTERS.find((d) => d.key === value.dates)?.label ?? 'Qualquer data'} onPress={() => setPage('dates')} />
            <Row icon="map-pin" color={palette.coral} title="Distrito" detail={value.district ? districtLabel(value.district) : 'Todos os distritos'} onPress={() => setPage('district')} />
            <Row icon="waves" color={palette.green} title="Praia" detail={beach?.name ?? 'Todas as praias'} onPress={() => setPage('beachId')} />
          </Card>
        )
      }
    </Drawer>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
});
