import { useNetInfo } from '@react-native-community/netinfo';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { ApiError } from '@/api/client';
import { AwningBand } from '@/components/Awning';
import { Icon, type IconName } from '@/components/Icon';
import { Mascot, type Mood } from '@/components/Mascot';
import { PressableScale } from '@/components/PressableScale';
import { Text, TextInput } from '@/components/Text';
import { API_URL } from '@/lib/config';
import { errorMessage, initials } from '@/lib/domain';
import { SPRING_SNAPPY } from '@/lib/motion';
import { colors, CONTROL_HEIGHT, palette, radius, shadows, spacing, tones, type, type Tone } from '@/lib/theme';

// --- Botões ---

type ButtonProps = {
  title: string;
  onPress: () => void;
  // `light`: secundário sobre fundos de cor.
  variant?: 'primary' | 'secondary' | 'light' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  // Texto de confirmação: o botão fica verde, com um visto, antes de a página fechar (hooks/useDone).
  done?: string | null;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

const BUTTONS = {
  primary: { bg: palette.neutral900, fg: palette.white },
  secondary: { bg: palette.neutral100, fg: palette.neutral900 },
  light: { bg: palette.white, fg: palette.neutral900 },
  danger: { bg: palette.coral100, fg: palette.coral600 },
  ghost: { bg: 'transparent', fg: palette.neutral900 },
} as const;

export function Button({ title, onPress, variant = 'primary', icon, loading, done, disabled, style, small }: ButtonProps) {
  const { bg, fg } = BUTTONS[variant];
  const isDisabled = disabled || loading || !!done;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={done ?? title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading && !done }}
      onPress={onPress}
      disabled={isDisabled}
      style={[styles.button, small && styles.buttonSmall, { backgroundColor: bg }, disabled && { opacity: 0.5 }, style]}
    >
      {/* O texto fica sempre no sítio para o botão não mudar de largura ao carregar. */}
      <View style={[styles.buttonContent, (loading || done) && { opacity: 0 }]}>
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Text style={[small ? type.smallMedium : type.bodyMedium, { color: fg, textAlign: 'center' }]}>{title}</Text>
      </View>
      {loading && !done ? (
        <View style={styles.buttonSpinner}>
          <ActivityIndicator color={fg} />
        </View>
      ) : null}
      {done ? (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.buttonSpinner, styles.buttonDone]}>
          <Animated.View entering={ZoomIn.springify().damping(SPRING_SNAPPY.damping).stiffness(SPRING_SNAPPY.stiffness).delay(60)}>
            <Icon name="check" size={20} color={palette.neutral900} />
          </Animated.View>
          <Text style={type.bodyMedium}>{done}</Text>
        </Animated.View>
      ) : null}
    </PressableScale>
  );
}

type IconButtonProps = { icon: IconName; label: string; onPress: () => void; elevated?: boolean; size?: number; disabled?: boolean; style?: StyleProp<ViewStyle> };

// Botão redondo só com ícone. `elevated` é para cima do mapa e de fundos de cor.
export function IconButton({ icon, label, onPress, elevated, size = 44, disabled, style }: IconButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.iconButton,
        { width: size, height: size },
        elevated && { backgroundColor: palette.white, boxShadow: shadows.elevated },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Icon name={icon} size={20} />
    </PressableScale>
  );
}

// --- Campos ---

export function FieldLabel({ children, optional }: { children: string; optional?: boolean }) {
  return (
    <Text style={styles.label}>
      {children}
      {optional ? ' (opcional)' : ''}
    </Text>
  );
}

export type FieldProps = TextInputProps & {
  ref?: ComponentProps<typeof TextInput>['ref'];
  label: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
};

// Sem contorno: o estado vê-se no fundo.
export const inputBackground = (state: { error?: boolean; active?: boolean }) =>
  state.error ? palette.coral100 : state.active ? palette.neutral200 : palette.neutral100;

export function Field({ label, error, hint, optional, style, onFocus, onBlur, secureTextEntry, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.field}>
      <FieldLabel optional={optional}>{label}</FieldLabel>
      <View>
        <TextInput
          placeholderTextColor={colors.placeholder}
          // O leitor de ecrã não liga sozinho a etiqueta nem o erro ao campo.
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={secureTextEntry && !revealed}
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
            secureTextEntry && { paddingRight: 56 },
            { backgroundColor: inputBackground({ error: !!error, active: focused }) },
            props.editable === false && { opacity: 0.6 },
            style,
          ]}
          {...props}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
            style={styles.reveal}
          >
            <Icon name={revealed ? 'eye-off' : 'eye'} size={20} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

type SearchBarProps = { value: string; onChangeText: (text: string) => void; placeholder: string } & Pick<TextInputProps, 'onFocus' | 'onBlur' | 'autoFocus'>;

// Pesquisa flutuante, em baixo, à mão do polegar.
export function SearchBar({ value, onChangeText, placeholder, ...props }: SearchBarProps) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={20} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.searchInput}
        {...props}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Limpar pesquisa">
          <Icon name="x" size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

// --- Cartões ---

type CardProps = { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; color?: string; label?: string };

export function Card({ children, style, onPress, color = colors.surface, label }: CardProps) {
  const look = [styles.card, { backgroundColor: color }, style];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} pressedScale={0.98} style={look}>
      {children}
    </PressableScale>
  );
}

// Cartão branco com a faixa de toldo no topo: bilhetes e perfil.
export function AwningCard({ children, style, bandHeight, pair, color = palette.white }: { children: ReactNode; style?: StyleProp<ViewStyle>; bandHeight?: number; pair?: readonly [string, string]; color?: string }) {
  return (
    <View style={[styles.awningShadow, style]}>
      <View style={[styles.awningCard, { backgroundColor: color }]}>
        <AwningBand height={bandHeight} pair={pair} />
        {children}
      </View>
    </View>
  );
}

// Picotado do bilhete, com os dois recortes da cor do fundo.
export function Perforation({ background }: { background: string }) {
  return (
    <View style={styles.perforation}>
      <View style={[styles.notch, { left: -10, backgroundColor: background }]} />
      <View style={styles.dashes} />
      <View style={[styles.notch, { right: -10, backgroundColor: background }]} />
    </View>
  );
}

// Carimbo de presença, ligeiramente rodado.
export function Stamp({ label = 'Presente', large }: { label?: string; large?: boolean }) {
  return (
    <View style={[styles.stamp, large && styles.stampLarge]}>
      <Text style={[large ? type.label : type.smallMedium, { color: palette.green700 }]}>{label}</Text>
    </View>
  );
}

// --- Etiquetas e chips ---

export function Badge({ label, tone = 'neutral', icon, style }: { label: string; tone?: Tone; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const { bg, fg } = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <Text style={[type.caption, { color: fg }]}>{label}</Text>
    </View>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; dropdown?: boolean; disabled?: boolean };

export function Chip({ label, selected, onPress, dropdown, disabled }: ChipProps) {
  const fg = selected ? palette.white : palette.neutral900;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? palette.neutral900 : palette.neutral100 }]}
    >
      <Text style={[type.smallMedium, { color: fg }]}>{label}</Text>
      {dropdown ? <Icon name="chevron-down" size={16} color={fg} /> : null}
    </PressableScale>
  );
}

// --- Linhas ---

export function IconCircle({ icon, color = palette.neutral200, size = 40 }: { icon: IconName; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size / 2} />
    </View>
  );
}

type RowProps = { icon: IconName; color?: string; title: string; detail?: string | null; onPress?: () => void; right?: ReactNode };

// Ícone num círculo de cor, título e detalhe. Com `onPress` ganha a seta.
export function Row({ icon, color, title, detail, onPress, right }: RowProps) {
  const content = (
    <>
      <IconCircle icon={icon} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={type.bodyMedium}>{title}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={20} /> : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail ?? undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

const AVATAR_COLORS = [palette.sun, palette.sky, palette.green, palette.coral200];

// A API guarda as fotografias no seu próprio disco ou no Cloudinary; no primeiro caso o endereço vem sem o servidor.
export const photoUri = (url: string) => (url.startsWith('/') ? `${API_URL}${url}` : url);

export function Avatar({ name, size = 44, color, url }: { name: string; size?: number; color?: string; url?: string | null }) {
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? AVATAR_COLORS[hash % AVATAR_COLORS.length] }]}
    >
      {url ? (
        <Image source={{ uri: photoUri(url) }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <Text style={[type.smallMedium, { fontSize: size * 0.34, lineHeight: size * 0.48 }]}>{initials(name)}</Text>
      )}
    </View>
  );
}

export function ProgressBar({ value, color = palette.green, style }: { value: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.track, style]}>
      <View style={[styles.fill, { width: `${Math.min(Math.max(value, 0), 1) * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

// Segmentos dos passos de um formulário ou de uma retrospetiva.
export function StepProgress({ step, total, color = palette.neutral900, style }: { step: number; total: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.steps, style]} accessible accessibilityLabel={`Passo ${step} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.step, { backgroundColor: color, opacity: i < step ? 1 : 0.16 }]} />
      ))}
    </View>
  );
}

// --- Estados ---

export function Loading() {
  return (
    <View style={styles.center} accessibilityLabel="A carregar">
      <ActivityIndicator size="large" color={palette.neutral900} />
    </View>
  );
}

type EmptyProps = { title: string; message?: string; mood?: Mood; action?: { title: string; onPress: () => void } };

export function EmptyState({ title, message, mood = 'neutral', action }: EmptyProps) {
  return (
    <View style={styles.center}>
      <Mascot size={120} mood={mood} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
      {action ? <Button title={action.title} onPress={action.onPress} style={styles.emptyAction} /> : null}
    </View>
  );
}

export const isOffline = (error: unknown) => error instanceof ApiError && error.status === 0;

// Sem resposta da API (estado 0) mostra "Sem ligação"; qualquer outro erro, o que correu mal.
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <EmptyState
      mood="sad"
      title={isOffline(error) ? 'Sem ligação' : 'Algo correu mal'}
      message={errorMessage(error)}
      action={onRetry ? { title: 'Tentar outra vez', onPress: onRetry } : undefined}
    />
  );
}

type NoticeProps = { icon?: IconName; title?: string; children?: string; tone?: Tone; style?: StyleProp<ViewStyle>; onPress?: () => void };

export function Notice({ icon = 'triangle-alert', title, children, tone = 'coral', style, onPress }: NoticeProps) {
  return (
    <Card color={tone === 'neutral' ? palette.neutral100 : tones[tone].bg} onPress={onPress} label={title ?? children} style={[styles.notice, style]}>
      <Icon name={icon} size={20} />
      <View style={{ flex: 1 }} accessibilityRole={tone === 'coral' ? 'alert' : undefined}>
        {title ? <Text style={type.smallMedium}>{title}</Text> : null}
        {children ? <Text style={title ? styles.noticeText : type.smallMedium}>{children}</Text> : null}
      </View>
      {onPress ? <Icon name="chevron-right" size={20} /> : null}
    </Card>
  );
}

// Aviso por cima de dados já carregados, quando o telemóvel fica sem rede.
export function OfflineNotice({ style }: { style?: StyleProp<ViewStyle> }) {
  const { isConnected } = useNetInfo();
  if (isConnected !== false) return null;
  return (
    <Notice icon="wifi-off" tone="sun" style={style}>
      Sem ligação. Estes são os últimos dados.
    </Notice>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={type.subheading} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: CONTROL_HEIGHT, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { minHeight: 44, paddingHorizontal: spacing.lg },
  buttonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  buttonSpinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  buttonDone: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.pill, backgroundColor: palette.green },
  iconButton: { borderRadius: radius.pill, backgroundColor: palette.neutral100, alignItems: 'center', justifyContent: 'center' },
  field: { marginBottom: spacing.lg },
  label: { ...type.smallMedium, marginBottom: spacing.sm },
  input: { minHeight: CONTROL_HEIGHT, paddingHorizontal: 20, paddingVertical: spacing.md, borderRadius: radius.pill, fontSize: 16, color: colors.text },
  inputMultiline: { minHeight: 112, paddingTop: spacing.lg, borderRadius: radius.lg, textAlignVertical: 'top' },
  reveal: { position: 'absolute', right: 4, top: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...type.smallMedium, color: colors.danger, marginTop: spacing.sm },
  hint: { ...type.small, color: colors.textSoft, marginTop: spacing.sm },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: CONTROL_HEIGHT,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: palette.white,
    boxShadow: shadows.elevated,
  },
  searchInput: { flex: 1, height: '100%', fontSize: 16, color: colors.text },
  card: { borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.lg },
  awningShadow: { borderRadius: radius.card, boxShadow: shadows.elevated },
  awningCard: { borderRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden' },
  perforation: { height: 20, justifyContent: 'center' },
  notch: { position: 'absolute', width: 20, height: 20, borderRadius: 10 },
  dashes: { marginHorizontal: 20, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: palette.neutral300 },
  stamp: { borderWidth: 2, borderColor: palette.green700, borderRadius: 12, paddingHorizontal: spacing.lg, paddingVertical: 6, transform: [{ rotate: '-5deg' }] },
  stampLarge: { paddingHorizontal: 64, paddingVertical: spacing.lg, borderRadius: radius.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: spacing.sm },
  detail: { ...type.small, color: colors.textSoft },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: palette.neutral200, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 4, borderRadius: 2 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyTitle: { ...type.subheading, textAlign: 'center', marginTop: spacing.xl },
  emptyMessage: { ...type.body, color: colors.textSoft, textAlign: 'center', maxWidth: 300 },
  emptyAction: { alignSelf: 'stretch', marginTop: spacing.xl },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  noticeText: { ...type.small },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md },
});

// Partilhados com os campos de data (form.tsx), para terem o mesmo aspeto.
export const fieldStyles = { field: styles.field, input: styles.input, errorText: styles.errorText, hint: styles.hint };
