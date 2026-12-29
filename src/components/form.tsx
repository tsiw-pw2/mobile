import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format, isValid, parse } from 'date-fns';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useController, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardController } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, Field, FieldLabel, fieldStyles, inputBackground, type FieldProps } from '@/components/ui';
import { useDragToClose } from '@/hooks/useDragToClose';
import { usePanelEdge } from '@/hooks/usePanelEdge';
import { fullDate } from '@/lib/domain';
import { DRAWER_CLOSE, DRAWER_OPEN } from '@/lib/motion';
import { colors, CONTROL_HEIGHT, palette, radius, spacing, type } from '@/lib/theme';

// --- Página de formulário: mantém o campo ativo acima do teclado ---

type FormScrollProps = Pick<React.ComponentProps<typeof KeyboardAwareScrollView>, 'children' | 'contentContainerStyle' | 'refreshControl' | 'onScroll'> & {
  // Quanto o rodapé ocupa acima do teclado.
  footerHeight: number;
};

// Sem rodapé, deixa à vista o botão que vem logo a seguir ao campo (por exemplo, "Publicar" nos comentários).
const INLINE_BUTTON = CONTROL_HEIGHT + spacing.md;

export function FormScroll({ children, footerHeight, ...props }: FormScrollProps) {
  return (
    <KeyboardAwareScrollView {...props} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" bottomOffset={spacing.xl + (footerHeight || INLINE_BUTTON)}>
      {children}
    </KeyboardAwareScrollView>
  );
}

// --- Campo de texto ligado ao formulário ---

type Bound<T extends FieldValues> = { control: Control<T>; name: FieldPathByValue<T, string> };

export function FormField<T extends FieldValues>({ control, name, ...props }: Bound<T> & Omit<FieldProps, 'value' | 'error' | 'ref'>) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  return (
    <Field
      {...props}
      ref={ref}
      value={value}
      onChangeText={onChange}
      onBlur={onBlur}
      error={fieldState.error?.message}
    />
  );
}

// --- Escolha de uma lista: parece um campo e abre as opções num painel ---

type SelectFieldProps<T extends FieldValues> = Bound<T> & { label: string; placeholder?: string; options: { key: string; label: string }[]; disabled?: boolean; onSelect?: (key: string) => void };

export function FormSelectField<T extends FieldValues>({ control, name, label, placeholder = 'Escolher', options, disabled, onSelect }: SelectFieldProps<T>) {
  const tray = useTray();
  const { field, fieldState } = useController({ control, name });
  const error = fieldState.error?.message;
  const shown = options.find((o) => o.key === field.value)?.label;

  function open() {
    void KeyboardController.dismiss();
    tray.choose({ title: label, selected: field.value, choices: options,
      onSelect: (key) => {
        field.onChange(key);
        onSelect?.(key);
      },
    });
  }

  return (
    <View style={fieldStyles.field}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        ref={(node) => field.ref(node ? { focus: () => node.focus() } : null)}
        onPress={open}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        accessibilityLabel={`${label}: ${shown ?? 'por escolher'}`}
        accessibilityHint={error ?? (disabled ? placeholder : undefined)}
        style={[fieldStyles.input, styles.select, { backgroundColor: inputBackground({ error: !!error }) }, disabled && { opacity: 0.5 }]}
      >
        <Text style={[styles.value, { flex: 1 }, !shown && { color: colors.placeholder }]} numberOfLines={1}>
          {shown ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={20} />
      </Pressable>
      {error ? <Text style={fieldStyles.errorText}>{error}</Text> : null}
    </View>
  );
}

// --- Data e hora com o seletor do sistema ---

// No formulário (e na API) as datas são AAAA-MM-DD e as horas HH:MM.
const VALUE_FORMAT = { date: 'yyyy-MM-dd', time: 'HH:mm' };

type DateFieldProps<T extends FieldValues> = Bound<T> & {
  label: string;
  mode?: 'date' | 'time';
  placeholder?: string;
  hint?: string;
  // Mostrar "Limpar" quando o campo pode ficar vazio.
  clearable?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
  // Onde o seletor abre enquanto não há valor.
  initialDate?: Date;
};

export function FormDateField<T extends FieldValues>(props: DateFieldProps<T>) {
  const { control, name, label, mode = 'date', placeholder, hint, clearable, minimumDate, maximumDate, initialDate } = props;
  const { field, fieldState } = useController({ control, name });
  // Data escolhida no painel do iPhone, ainda por confirmar; null = painel fechado.
  const [draft, setDraft] = useState<Date | null>(null);
  const edge = usePanelEdge();
  const error = fieldState.error?.message;

  const parsed = field.value ? parse(field.value, VALUE_FORMAT[mode], new Date()) : null;
  const current = parsed && isValid(parsed) ? parsed : null;

  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { drag, handlers } = useDragToClose(close);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * PANEL_TRAVEL + drag.get() }] }));
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // O painel desce antes de sair do ecrã.
  function close() {
    if (timer.current) return;
    progress.set(withTiming(0, DRAWER_CLOSE));
    timer.current = setTimeout(() => {
      timer.current = null;
      drag.set(0);
      setDraft(null);
    }, DRAWER_CLOSE.duration);
  }

  function commit(date: Date | null) {
    field.onChange(date ? format(date, VALUE_FORMAT[mode]) : '');
    if (draft) close();
  }

  function open() {
    void KeyboardController.dismiss();
    let value = current ?? initialDate ?? new Date();
    if (minimumDate && value < minimumDate) value = minimumDate;
    if (maximumDate && value > maximumDate) value = maximumDate;
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode,
        is24Hour: true,
        minimumDate,
        maximumDate,
        onValueChange: (_event, date) => commit(date),
        ...(clearable ? { neutralButton: { label: 'Limpar' }, onNeutralButtonPress: () => commit(null) } : {}),
      });
    } else {
      setDraft(value);
    }
  }

  // O seletor do sistema não existe no browser: aí escreve-se a data.
  if (Platform.OS === 'web') {
    return <FormField control={control} name={name} label={label} hint={hint} placeholder={mode === 'date' ? 'AAAA-MM-DD' : 'HH:MM'} />;
  }

  const shown = current ? (mode === 'date' ? fullDate(field.value) : field.value) : null;
  return (
    <View style={fieldStyles.field}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        ref={(node) => field.ref(node ? { focus: () => node.focus() } : null)}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown ?? 'por escolher'}`}
        accessibilityHint={error ?? hint}
        style={[fieldStyles.input, styles.trigger, { backgroundColor: inputBackground({ error: !!error, active: draft != null }) }]}
      >
        <Text style={[styles.value, !shown && { color: colors.placeholder }]}>{shown ?? placeholder ?? 'Escolher'}</Text>
      </Pressable>
      {error ? <Text style={fieldStyles.errorText}>{error}</Text> : hint ? <Text style={fieldStyles.hint}>{hint}</Text> : null}

      {/* Modal próprio: um painel na raiz da app não abre por cima dos ecrãs que já são modais no iPhone. */}
      <Modal visible={draft != null} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
        <Animated.View style={[styles.backdrop, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Fechar" />
        </Animated.View>
        <Animated.View
          onLayout={() => {
            if (!timer.current) progress.set(withTiming(1, DRAWER_OPEN));
          }}
          style={[styles.panel, { bottom: edge.margin }, edge.corners, panel]}
          accessibilityViewIsModal
        >
          {/* Só o topo arrasta: por baixo, o gesto é das rodas do seletor. */}
          <View style={styles.panelTop} {...handlers}>
            <View style={styles.handle} />
            <Text style={styles.title}>{label}</Text>
          </View>
          {draft ? (
            <DateTimePicker
              value={draft}
              mode={mode}
              display="spinner"
              locale="pt-PT"
              themeVariant="light"
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              onValueChange={(_event, date) => setDraft(date)}
              style={styles.picker}
            />
          ) : null}
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              {clearable && current ? (
                <Button title="Limpar" variant="secondary" onPress={() => commit(null)} />
              ) : (
                <Button title="Cancelar" variant="secondary" onPress={close} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Confirmar" onPress={() => commit(draft)} />
            </View>
          </View>
        </Animated.View>
      </Modal>
    </View>
  );
}

// --- Mensagem de erro geral ou de um grupo de opções ---

export function FormError({ children, style }: { children?: ReactNode; style?: React.ComponentProps<typeof Text>['style'] }) {
  if (!children) return null;
  return (
    <Text style={[styles.error, style]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

// Mais do que a altura do painel, para sair por completo.
const PANEL_TRAVEL = 480;

const styles = StyleSheet.create({
  trigger: { justifyContent: 'center' },
  select: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  value: { ...type.body },
  error: { ...type.smallMedium, color: colors.danger, marginBottom: spacing.md },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.backdrop },
  panel: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.sheet,
    borderCurve: 'continuous',
    backgroundColor: palette.white,
  },
  panelTop: { marginTop: -spacing.xl, marginHorizontal: -spacing.xl, paddingTop: spacing.xl, paddingHorizontal: spacing.xl },
  handle: { position: 'absolute', top: spacing.sm, alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: palette.neutral300 },
  title: { ...type.heading },
  picker: { alignSelf: 'center', height: 216, width: '100%' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
