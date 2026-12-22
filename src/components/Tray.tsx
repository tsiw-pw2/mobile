import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { PressableScale } from '@/components/PressableScale';
import { Button } from '@/components/ui';
import { errorMessage } from '@/lib/domain';
import { SPRING_SHEET, SPRING_SNAPPY } from '@/lib/motion';
import { palette, radius, spacing } from '@/lib/theme';

// Painel flutuante que substitui os alertas do sistema. A pergunta, o progresso e o resultado
// acontecem no mesmo painel, que muda de altura em vez de fechar e abrir outro.

type IconName = ComponentProps<typeof Ionicons>['name'];
type Message = { title: string; message?: string };

type AskOptions = Message & {
  icon?: IconName;
  confirmLabel: string;
  destructive?: boolean;
  // Corre depois de confirmar, com o painel aberto. Se devolver uma mensagem, mostra-a como sucesso.
  run?: () => Promise<Message | void>;
};

type Choice = { key: string; label: string; color?: string };

type ChooseOptions = {
  title: string;
  choices: Choice[];
  selected: string;
  onSelect: (key: string) => void;
};

type Tray = {
  // Lista de opções (substitui um dropdown): escolher aplica e fecha.
  choose: (options: ChooseOptions) => void;
  // Devolve true se o utilizador confirmou e a ação (se houver) correu bem.
  ask: (options: AskOptions) => Promise<boolean>;
  // Resolve quando o painel fecha.
  success: (message: Message) => Promise<void>;
  error: (e: unknown) => void;
  // Aviso com texto próprio; resolve quando o painel fecha.
  warn: (message: Message) => Promise<void>;
};

type Step =
  | { kind: 'ask'; options: AskOptions }
  | { kind: 'choose'; options: ChooseOptions }
  | { kind: 'success' | 'error'; message: Message };

const CLOSE_MS = 200;
const SUCCESS_MS = 1900;
const OFFSCREEN = 520;

const TrayContext = createContext<Tray | null>(null);

export function useTray(): Tray {
  const tray = useContext(TrayContext);
  if (!tray) throw new Error('useTray must be used inside TrayProvider');
  return tray;
}

export function TrayProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<((confirmed: boolean) => void) | null>(null);
  const progress = useSharedValue(0);
  const height = useSharedValue(0);

  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(progress.get(), 1) }));
  const sheet = useAnimatedStyle(() => ({
    height: height.get(),
    transform: [{ translateY: (1 - progress.get()) * OFFSCREEN }],
  }));

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const close = useCallback(
    (confirmed: boolean) => {
      if (timer.current) clearTimeout(timer.current);
      progress.set(withTiming(0, { duration: CLOSE_MS }));
      timer.current = setTimeout(() => {
        timer.current = null;
        setStep(null);
        height.set(0);
        const done = settle.current;
        settle.current = null;
        done?.(confirmed);
      }, CLOSE_MS);
    },
    [progress, height],
  );

  // Mostrar um passo; se o painel já estiver aberto, transforma-se no novo conteúdo.
  const show = useCallback(
    (next: Step) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setStep(next);
      progress.set(withSpring(1, SPRING_SHEET));
      if (next.kind === 'ask' || next.kind === 'choose') return;
      const ok = next.kind === 'success';
      void Haptics.notificationAsync(
        ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      );
      AccessibilityInfo.announceForAccessibility([next.message.title, next.message.message].filter(Boolean).join('. '));
      if (ok) timer.current = setTimeout(() => close(true), SUCCESS_MS);
    },
    [progress, close],
  );

  const tray = useMemo<Tray>(() => {
    // Abrir um pedido novo dá como cancelado o que estivesse à espera.
    const open = (next: Step) =>
      new Promise<boolean>((resolve) => {
        settle.current?.(false);
        settle.current = resolve;
        show(next);
      });
    return {
      choose: (options) => void open({ kind: 'choose', options }),
      ask: (options) => open({ kind: 'ask', options }),
      success: async (message) => {
        await open({ kind: 'success', message });
      },
      error: (e) => void open({ kind: 'error', message: { title: 'Não foi possível', message: errorMessage(e) } }),
      warn: async (message) => {
        await open({ kind: 'error', message });
      },
    };
  }, [show]);

  async function confirm(options: AskOptions) {
    if (!options.run) return close(true);
    setBusy(true);
    try {
      const message = await options.run();
      if (message) show({ kind: 'success', message });
      else close(true);
    } catch (e) {
      show({ kind: 'error', message: { title: 'Não foi possível', message: errorMessage(e) } });
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (!busy) close(step?.kind === 'success');
  }

  function onContentLayout(e: LayoutChangeEvent) {
    const next = e.nativeEvent.layout.height;
    if (height.get() === 0) height.set(next);
    else height.set(withSpring(next, SPRING_SHEET));
  }

  return (
    <TrayContext.Provider value={tray}>
      {children}
      <Modal
        visible={step != null}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={dismiss}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityRole="button" accessibilityLabel="Fechar" />
        </Animated.View>
        <View style={[styles.anchor, { paddingBottom: Math.max(insets.bottom, spacing.md) }]} pointerEvents="box-none">
          <Animated.View style={[styles.sheet, sheet]} accessibilityViewIsModal>
            {step ? (
              // Ao fechar, o painel inteiro já sai do ecrã: o conteúdo não precisa de animação de saída.
              <LayoutAnimationConfig skipExiting>
                <Animated.View
                  key={step.kind}
                  entering={FadeIn.duration(180).delay(40)}
                  exiting={FadeOut.duration(120)}
                  onLayout={onContentLayout}
                  style={styles.content}
                >
                  {step.kind === 'ask' ? (
                    <Ask options={step.options} busy={busy} onConfirm={() => void confirm(step.options)} onCancel={dismiss} />
                  ) : step.kind === 'choose' ? (
                    <Choose
                      options={step.options}
                      onSelect={(key) => {
                        step.options.onSelect(key);
                        close(true);
                      }}
                      onCancel={dismiss}
                    />
                  ) : (
                    <Result kind={step.kind} message={step.message} onClose={dismiss} />
                  )}
                </Animated.View>
              </LayoutAnimationConfig>
            ) : null}
          </Animated.View>
        </View>
      </Modal>
    </TrayContext.Provider>
  );
}

function Ask({ options, busy, onConfirm, onCancel }: { options: AskOptions; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const tint = options.destructive ? palette.red600 : palette.blue600;
  return (
    <>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: options.destructive ? palette.red50 : palette.blue50 }]}>
          <Ionicons name={options.icon ?? 'help'} size={24} color={tint} />
        </View>
        <Pressable onPress={onCancel} disabled={busy} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Fechar">
          <Ionicons name="close" size={18} color={palette.neutral500} />
        </Pressable>
      </View>
      <Text style={styles.title}>{options.title}</Text>
      {options.message ? <Text style={styles.message}>{options.message}</Text> : null}
      <View style={styles.actions}>
        <Button title="Voltar" variant="secondary" onPress={onCancel} disabled={busy} style={styles.action} />
        <Button
          title={options.confirmLabel}
          variant={options.destructive ? 'danger' : 'primary'}
          onPress={onConfirm}
          loading={busy}
          style={styles.action}
        />
      </View>
    </>
  );
}

function Choose({ options, onSelect, onCancel }: { options: ChooseOptions; onSelect: (key: string) => void; onCancel: () => void }) {
  // Listas longas (ex.: distritos) deslizam dentro do painel em vez de saírem do ecrã.
  const maxHeight = useWindowDimensions().height * 0.6;
  return (
    <>
      <View style={styles.chooseHeader}>
        <Text style={styles.title}>{options.title}</Text>
        <Pressable onPress={onCancel} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Fechar">
          <Ionicons name="close" size={18} color={palette.neutral500} />
        </Pressable>
      </View>
      <ScrollView style={[styles.choices, { maxHeight }]} alwaysBounceVertical={false}>
        {options.choices.map((c) => {
          const active = c.key === options.selected;
          return (
            <PressableScale
              key={c.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onSelect(c.key)}
              pressedScale={0.98}
              style={[styles.choice, active && styles.choiceActive]}
            >
              <View style={[styles.dot, { backgroundColor: c.color ?? palette.neutral300 }]} />
              <Text style={styles.choiceText}>{c.label}</Text>
              {active ? <Ionicons name="checkmark" size={20} color={palette.blue600} /> : null}
            </PressableScale>
          );
        })}
      </ScrollView>
    </>
  );
}

function Result({ kind, message, onClose }: { kind: 'success' | 'error'; message: Message; onClose: () => void }) {
  const ok = kind === 'success';
  return (
    <View style={styles.result}>
      <Animated.View
        entering={ZoomIn.springify().damping(SPRING_SNAPPY.damping).stiffness(SPRING_SNAPPY.stiffness).delay(80)}
      >
        <Ionicons name={ok ? 'checkmark-circle' : 'alert-circle'} size={64} color={ok ? palette.emerald600 : palette.red600} />
      </Animated.View>
      <Text style={[styles.title, styles.centered]}>{message.title}</Text>
      {message.message ? <Text style={[styles.message, styles.centered]}>{message.message}</Text> : null}
      {ok ? null : <Button title="Fechar" variant="secondary" onPress={onClose} style={styles.resultAction} />}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(10, 10, 10, 0.4)' },
  anchor: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.md },
  sheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: palette.white,
    borderRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Absoluto: mede a sua própria altura enquanto o painel anima até ela.
  content: { position: 'absolute', top: 0, left: 0, right: 0, padding: spacing.xl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.lg },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.neutral100,
  },
  chooseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  choices: { marginHorizontal: -spacing.md, flexGrow: 0 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
  choiceActive: { backgroundColor: palette.neutral100 },
  choiceText: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '500', color: palette.neutral950 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600', color: palette.neutral950 },
  message: { fontSize: 15, lineHeight: 22, color: palette.neutral600, marginTop: spacing.xs },
  centered: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  action: { flex: 1, minHeight: 50, borderRadius: radius.pill },
  result: { alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  resultAction: { alignSelf: 'stretch', minHeight: 50, borderRadius: radius.pill, marginTop: spacing.lg },
});
