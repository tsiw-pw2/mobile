import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type GestureResponderHandlers, type LayoutChangeEvent, type ScrollViewProps } from 'react-native';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { Text } from '@/components/Text';
import { PressableScale } from '@/components/PressableScale';
import { Button, IconButton } from '@/components/ui';
import { DONE_MS } from '@/hooks/useDone';
import { useDragToClose } from '@/hooks/useDragToClose';
import { usePanelEdge } from '@/hooks/usePanelEdge';
import { errorMessage } from '@/lib/domain';
import { DRAWER_CLOSE, DRAWER_OPEN, SPRING_SHEET, SPRING_SNAPPY } from '@/lib/motion';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

// Painel flutuante que substitui os alertas do sistema. A pergunta, o progresso e o resultado
// acontecem no mesmo painel, que muda de altura em vez de fechar e abrir outro.

type Message = { title: string; message?: string };

type AskOptions = Message & {
  confirmLabel: string;
  // Texto do botão que fecha sem fazer nada.
  cancelLabel?: string;
  // Segunda opção no lugar do botão que só fecha.
  other?: { label: string; onPress: () => void };
  destructive?: boolean;
  // Corre depois de confirmar, com o painel aberto. O título devolvido aparece no botão, com um visto; com mais
  // texto para ler, mostra-se o painel de sucesso.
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

const SUCCESS_MS = 1900;
// Folga para o painel sair por completo, com a margem de baixo.
const OFFSCREEN_GAP = 80;

const TrayContext = createContext<Tray | null>(null);

export function useTray(): Tray {
  const tray = useContext(TrayContext);
  if (!tray) throw new Error('useTray must be used inside TrayProvider');
  return tray;
}

export function TrayProvider({ children }: { children: ReactNode }) {
  const edge = usePanelEdge();
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<((confirmed: boolean) => void) | null>(null);
  // Cada abertura tem um número: obriga o conteúdo a medir-se de novo, e é a medição que faz o painel subir.
  const [opening, setOpening] = useState(0);
  const isOpen = useRef(false);
  const closing = useRef(false);
  const progress = useSharedValue(0);
  const height = useSharedValue(0);
  const { drag, scrollY, handlers, contentHandlers, scrollProps } = useDragToClose(dismiss, !busy);

  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(progress.get(), 1) }));
  const sheet = useAnimatedStyle(() => ({
    height: height.get(),
    transform: [{ translateY: (1 - progress.get()) * (height.get() + OFFSCREEN_GAP) + drag.get() }],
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
      closing.current = true;
      progress.set(withTiming(0, DRAWER_CLOSE));
      timer.current = setTimeout(() => {
        timer.current = null;
        isOpen.current = false;
        closing.current = false;
        setStep(null);
        height.set(0);
        drag.set(0);
        const done = settle.current;
        settle.current = null;
        done?.(confirmed);
      }, DRAWER_CLOSE.duration);
    },
    [progress, height, drag],
  );

  // Mostrar um passo; se o painel já estiver aberto, transforma-se no novo conteúdo.
  const show = useCallback(
    (next: Step) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      closing.current = false;
      setDone(null);
      setStep(next);
      scrollY.set(0);
      if (!isOpen.current) {
        isOpen.current = true;
        setOpening((n) => n + 1);
      } else if (height.get() > 0) {
        progress.set(withTiming(1, DRAWER_OPEN));
        drag.set(withSpring(0, SPRING_SHEET));
      }
      if (next.kind === 'ask' || next.kind === 'choose') return;
      const ok = next.kind === 'success';
      void Haptics.notificationAsync(
        ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      );
      AccessibilityInfo.announceForAccessibility([next.message.title, next.message.message].filter(Boolean).join('. '));
      if (ok) timer.current = setTimeout(() => close(true), SUCCESS_MS);
    },
    [progress, height, drag, scrollY, close],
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
    // Já está a descer: nem repete a ação, nem a corre depois de desistir.
    if (closing.current) return;
    if (!options.run) return close(true);
    setBusy(true);
    try {
      const message = await options.run();
      if (message?.message) show({ kind: 'success', message });
      else if (message) {
        setDone(message.title);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        AccessibilityInfo.announceForAccessibility(message.title);
        timer.current = setTimeout(() => close(true), DONE_MS);
      }
      else close(true);
    } catch (e) {
      show({ kind: 'error', message: { title: 'Não foi possível', message: errorMessage(e) } });
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    // Já está a descer: um segundo toque não muda a resposta.
    if (!busy && !closing.current) close(step?.kind === 'success' || done != null);
  }

  function onContentLayout(e: LayoutChangeEvent) {
    const next = e.nativeEvent.layout.height;
    if (height.get() === 0) {
      height.set(next);
      progress.set(withTiming(1, DRAWER_OPEN));
    } else height.set(withSpring(next, SPRING_SHEET));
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
        <View style={[styles.anchor, { paddingBottom: edge.margin }]} pointerEvents="box-none">
          <Animated.View style={[styles.sheet, edge.corners, sheet]} accessibilityViewIsModal {...contentHandlers}>
            {step ? (
              // Ao fechar, o painel inteiro já sai do ecrã: o conteúdo não precisa de animação de saída.
              <LayoutAnimationConfig skipExiting>
                <Animated.View
                  key={`${opening}-${step.kind}`}
                  entering={FadeIn.duration(180).delay(40)}
                  exiting={FadeOut.duration(120)}
                  onLayout={onContentLayout}
                  style={styles.content}
                >
                  {step.kind === 'ask' ? (
                    <Ask options={step.options} busy={busy} done={done} onConfirm={() => void confirm(step.options)} onCancel={dismiss} />
                  ) : step.kind === 'choose' ? (
                    <Choose
                      options={step.options}
                      onSelect={(key) => {
                        if (closing.current) return;
                        step.options.onSelect(key);
                        close(true);
                      }}
                      onCancel={dismiss}
                      dragHandlers={handlers}
                      scrollProps={scrollProps}
                    />
                  ) : (
                    <Result kind={step.kind} message={step.message} onClose={dismiss} />
                  )}
                </Animated.View>
              </LayoutAnimationConfig>
            ) : null}
            <View style={styles.handleArea} {...handlers}>
              <View style={styles.handle} />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </TrayContext.Provider>
  );
}

function Ask({ options, busy, done, onConfirm, onCancel }: { options: AskOptions; busy: boolean; done: string | null; onConfirm: () => void; onCancel: () => void }) {
  return (
    <>
      <Text style={styles.title} accessibilityRole="header">
        {options.title}
      </Text>
      {options.message ? <Text style={styles.message}>{options.message}</Text> : null}
      <View style={styles.actions}>
        <Button title={options.confirmLabel} variant={options.destructive ? 'danger' : 'primary'} onPress={onConfirm} loading={busy} done={done} />
        <Button
          title={options.other?.label ?? options.cancelLabel ?? 'Voltar'}
          variant="secondary"
          onPress={() => {
            onCancel();
            options.other?.onPress();
          }}
          disabled={busy || !!done}
        />
      </View>
    </>
  );
}

type ChooseProps = {
  options: ChooseOptions;
  onSelect: (key: string) => void;
  onCancel: () => void;
  dragHandlers: GestureResponderHandlers;
  scrollProps: ScrollViewProps;
};

function Choose({ options, onSelect, onCancel, dragHandlers, scrollProps }: ChooseProps) {
  // Listas longas (ex.: distritos) deslizam dentro do painel em vez de saírem do ecrã.
  const maxHeight = useWindowDimensions().height * 0.6;
  return (
    <>
      <View style={styles.chooseHeader} {...dragHandlers}>
        <Text style={styles.title}>{options.title}</Text>
        <IconButton icon="x" label="Fechar" onPress={onCancel} />
      </View>
      <ScrollView {...scrollProps} style={[styles.choices, { maxHeight }]}>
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
              {c.color ? <View style={[styles.dot, { backgroundColor: c.color }]} /> : null}
              <Text style={styles.choiceText}>{c.label}</Text>
              {active ? <Icon name="check" size={20} /> : null}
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
        <Mascot size={96} mood={ok ? 'happy' : 'sad'} />
      </Animated.View>
      <Text style={[styles.title, styles.centered]}>{message.title}</Text>
      {message.message ? <Text style={[styles.message, styles.centered]}>{message.message}</Text> : null}
      {ok ? null : <Button title="Fechar" variant="secondary" onPress={onClose} style={styles.resultAction} />}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: colors.backdrop },
  anchor: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.sm },
  sheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: palette.white,
    borderRadius: radius.sheet,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Absoluto: mede a sua própria altura enquanto o painel anima até ela.
  content: { position: 'absolute', top: 0, left: 0, right: 0, padding: spacing.lg, paddingTop: spacing.xl },
  // Cabe na margem de cima do conteúdo.
  handleArea: { position: 'absolute', top: 0, left: 0, right: 0, height: spacing.xl, alignItems: 'center', paddingTop: spacing.sm },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: palette.neutral300 },
  title: { ...type.heading, flexShrink: 1 },
  message: { ...type.body, color: colors.textSoft, marginTop: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  chooseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  choices: { flexGrow: 0 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
  },
  choiceActive: { backgroundColor: palette.neutral100 },
  choiceText: { ...type.bodyMedium, flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  result: { alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  resultAction: { alignSelf: 'stretch', marginTop: spacing.xl },
});
