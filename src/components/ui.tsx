import { Ionicons } from '@expo/vector-icons';
import { useNetInfo } from '@react-native-community/netinfo';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { ApiError } from '@/api/client';
import { PressableScale } from '@/components/PressableScale';
import { Text, TextInput } from '@/components/Text';
import { errorMessage, initials } from '@/lib/domain';
import { SPRING_SNAPPY, STAGGER_MS } from '@/lib/motion';
import { gradients, palette, radius, shadows, spacing, tones, type Tone } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Componentes equivalentes aos de `web/src/shared/components/ui`.

// --- Botão (Button.vue: primary / secondary / danger) ---

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

const BUTTON_VARIANTS = {
  primary: { backgroundImage: gradients.primary, boxShadow: shadows.btnPrimary, fg: palette.white },
  secondary: { backgroundImage: gradients.secondary, boxShadow: shadows.btnSecondary, fg: palette.neutral800 },
  danger: { backgroundImage: gradients.danger, boxShadow: shadows.btnDanger, fg: palette.white },
  ghost: { backgroundImage: undefined, boxShadow: undefined, fg: palette.neutral700 },
} as const;

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, small }: ButtonProps) {
  const v = BUTTON_VARIANTS[variant];
  const isDisabled = disabled || loading;
  const onDark = variant === 'primary' || variant === 'danger';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      onPress={onPress}
      disabled={isDisabled}
      // Área de toque de pelo menos 44 pontos, sem mudar o aspeto.
      hitSlop={small ? { top: 4, bottom: 4 } : undefined}
      style={[
        styles.button,
        small && styles.buttonSmall,
        { backgroundImage: v.backgroundImage, boxShadow: v.boxShadow },
        isDisabled && { opacity: 0.6 },
        style,
      ]}
    >
      {/* O texto fica sempre no sítio para o botão não mudar de largura ao carregar. */}
      <View style={[styles.buttonContent, loading && { opacity: 0 }]}>
        {icon ? <Ionicons name={icon} size={small ? 15 : 17} color={v.fg} /> : null}
        <Text
          style={[
            styles.buttonText,
            small && styles.buttonTextSmall,
            { color: v.fg },
            onDark && styles.buttonTextOnDark,
          ]}
        >
          {title}
        </Text>
      </View>
      {loading ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.buttonSpinner}>
          <ActivityIndicator color={v.fg} />
        </Animated.View>
      ) : null}
    </PressableScale>
  );
}

// --- Etiqueta de campo (FieldLabel.vue) ---

export function FieldLabel({ children, required, optional }: { children: string; required?: boolean; optional?: boolean }) {
  return (
    <Text style={styles.label}>
      {children}
      {required ? <Text style={styles.required}> *</Text> : null}
      {optional ? <Text style={styles.optional}> (opcional)</Text> : null}
    </Text>
  );
}

// --- Campo de texto (Input.vue / Textarea.vue: input-shadow + foco azul) ---

export type FieldProps = TextInputProps & {
  ref?: ComponentProps<typeof TextInput>['ref'];
  label: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  optional?: boolean;
};

export function Field({ label, error, hint, required, optional, style, onFocus, onBlur, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <FieldLabel required={required} optional={optional}>
        {label}
      </FieldLabel>
      <TextInput
        placeholderTextColor={palette.neutral500}
        // O leitor de ecrã não liga sozinho a etiqueta nem o erro ao campo.
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          props.multiline && styles.inputMultiline,
          { boxShadow: error ? shadows.inputError : focused ? shadows.inputFocus : shadows.input },
          props.editable === false && { opacity: 0.6 },
          style,
        ]}
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// --- Cartão (shadow-card) ---

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <PressableScale onPress={onPress} accessibilityRole="button" pressedScale={0.98} style={[styles.card, style]}>
        {children}
      </PressableScale>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

// --- Entrada em cascata dos itens de uma lista ---

const MAX_STAGGERED = 6;

export function ListItem({ index, children }: { index: number; children: ReactNode }) {
  // Só os primeiros (os que se veem ao abrir) animam; os restantes aparecem logo ao fazer scroll.
  if (index >= MAX_STAGGERED) return <View>{children}</View>;
  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(SPRING_SNAPPY.damping)
        .stiffness(SPRING_SNAPPY.stiffness)
        .delay(index * STAGGER_MS)}
    >
      {children}
    </Animated.View>
  );
}

// --- Etiqueta colorida (tableValueBadge.ts) ---

export function Badge({ label, tone = 'neutral', style }: { label: string; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, style]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

// --- Chip selecionável (filtros) ---

export function Chip({ label, selected, onPress, dropdown }: { label: string; selected: boolean; onPress: () => void; dropdown?: boolean }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={{ top: 5, bottom: 5 }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : styles.chipIdle]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
      {dropdown ? <Ionicons name="chevron-down" size={14} color={selected ? palette.white : palette.neutral500} /> : null}
    </PressableScale>
  );
}

// --- Linha com ícone ---

export function InfoRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={16} color={palette.neutral500} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

// --- Estados de carregamento, vazio e erro (ResourceEmptyState / ResourceErrorState) ---

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={palette.neutral500} />
    </View>
  );
}

export function EmptyState({ icon = 'leaf-outline', title, message }: { icon?: IconName; title: string; message?: string }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={28} color={palette.neutral400} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
    </View>
  );
}

// Sem resposta da API (estado 0) mostra "Sem ligação"; qualquer outro erro, o que correu mal.
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const offline = error instanceof ApiError && error.status === 0;
  return (
    <View style={styles.center}>
      {offline ? <Ionicons name="cloud-offline-outline" size={28} color={palette.neutral400} /> : null}
      <Text style={styles.emptyTitle}>{offline ? 'Sem ligação' : 'Algo correu mal'}</Text>
      <Text style={styles.emptyMessage}>{errorMessage(error)}</Text>
      {onRetry ? <Button title="Tentar novamente" onPress={onRetry} small style={{ marginTop: spacing.sm }} /> : null}
    </View>
  );
}

// Aviso por cima de dados já carregados, quando o telemóvel fica sem rede.
export function OfflineNotice() {
  const { isConnected } = useNetInfo();
  if (isConnected !== false) return null;
  return <InfoRow icon="cloud-offline-outline" text="Sem ligação. Estes são os últimos dados carregados." />;
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{initials(name)}</Text>
    </View>
  );
}

// --- Logótipo (LogoMark.vue: dois círculos recortados num círculo) ---

export function LogoMark({ size = 28 }: { size?: number }) {
  const s = size / 28;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}
    >
      <View style={[styles.logoCircle, { left: (12 - 14) * s, top: (26 - 14) * s, width: 28 * s, height: 28 * s, backgroundColor: palette.brandSky }]} />
      <View style={[styles.logoCircle, { left: (25 - 14) * s, top: (25 - 14) * s, width: 28 * s, height: 28 * s, backgroundColor: palette.brandGreen }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    minHeight: 44,
  },
  buttonSmall: { minHeight: 36 },
  buttonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonSpinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  buttonTextSmall: { fontSize: 14 },
  buttonTextOnDark: { textShadowColor: 'rgba(0, 0, 0, 0.25)', textShadowOffset: { width: 0, height: 0.5 }, textShadowRadius: 1 },
  field: { marginBottom: spacing.lg },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.neutral900, marginBottom: spacing.sm },
  required: { color: palette.red500 },
  optional: { color: palette.neutral500, fontWeight: '500' },
  input: {
    backgroundColor: palette.white,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 44,
    fontSize: 15,
    fontWeight: '500',
    color: palette.neutral900,
  },
  inputMultiline: { minHeight: 94, textAlignVertical: 'top' },
  errorText: { color: palette.red600, fontSize: 14, lineHeight: 18, fontWeight: '500', marginTop: spacing.sm },
  hint: { color: palette.neutral500, fontSize: 13, marginTop: 6 },
  card: {
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    boxShadow: shadows.card,
    padding: spacing.lg,
  },
  badge: { alignSelf: 'flex-start', borderRadius: radius.xs, paddingHorizontal: 4, paddingVertical: 2 },
  badgeText: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 7 },
  chipIdle: { backgroundImage: gradients.secondary, boxShadow: shadows.btnSecondary },
  chipSelected: { backgroundColor: palette.neutral950, boxShadow: shadows.navActive },
  chipText: { fontSize: 14, lineHeight: 20, color: palette.neutral700, fontWeight: '600' },
  chipTextSelected: { color: palette.white },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  infoText: { fontSize: 14, lineHeight: 20, color: palette.neutral600, flexShrink: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyTitle: { fontSize: 16, lineHeight: 24, fontWeight: '500', color: palette.neutral950, textAlign: 'center' },
  emptyMessage: { fontSize: 14, lineHeight: 20, color: palette.neutral600, textAlign: 'center', maxWidth: 320 },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: palette.neutral950 },
  avatar: {
    backgroundColor: palette.neutral100,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 0px 0px 1px ${palette.neutral200}`,
  },
  avatarText: { color: palette.neutral700, fontWeight: '600' },
  logoCircle: { position: 'absolute', borderRadius: 999 },
});

// Partilhados com os campos de data (form.tsx), para terem o mesmo aspeto.
export const fieldStyles = {
  field: styles.field,
  input: styles.input,
  errorText: styles.errorText,
  hint: styles.hint,
};
