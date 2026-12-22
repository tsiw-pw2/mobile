import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, parseISO, startOfMonth } from 'date-fns';
import { pt } from 'date-fns/locale';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Card, IconButton } from '@/components/ui';
import { longDay, todayIso } from '@/lib/domain';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

const DAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const iso = (date: Date) => format(date, 'yyyy-MM-dd');

// Um mês à vista; os dias que já passaram não se escolhem.
export function MonthCalendar({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  const [month, setMonth] = useState(() => startOfMonth(value ? parseISO(value) : new Date()));
  const today = todayIso();
  const name = format(month, "MMMM 'de' yyyy", { locale: pt });
  // A semana começa à segunda.
  const blanks = (getDay(month) + 6) % 7;
  return (
    <Card style={{ borderRadius: radius.card }}>
      <View style={styles.header}>
        <Text style={[type.label, { flex: 1 }]}>{name[0].toUpperCase() + name.slice(1)}</Text>
        <IconButton icon="chevron-left" label="Mês anterior" onPress={() => setMonth(addMonths(month, -1))} disabled={iso(month) <= today} />
        <IconButton icon="chevron-right" label="Mês seguinte" onPress={() => setMonth(addMonths(month, 1))} />
      </View>
      <View style={styles.grid}>
        {DAYS.map((day, i) => (
          <View key={i} style={styles.cell}>
            <Text style={[type.caption, { color: colors.textSoft }]}>{day}</Text>
          </View>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <View key={`blank${i}`} style={styles.cell} />
        ))}
        {eachDayOfInterval({ start: month, end: endOfMonth(month) }).map((date) => {
          const day = iso(date);
          const selected = day === value;
          const past = day < today;
          return (
            <Pressable key={day} disabled={past} onPress={() => onChange(day)} accessibilityRole="button" accessibilityLabel={longDay(day)} accessibilityState={{ selected, disabled: past }} style={styles.cell}>
              <View style={[styles.day, selected && { backgroundColor: palette.neutral900 }]}>
                <Text style={[type.bodyMedium, past && { color: palette.neutral400 }, selected && { color: palette.white }]}>{date.getDate()}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
