import { useEffect, useRef, useState } from 'react';
import { PanResponder, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { SPRING_SHEET } from '@/lib/motion';

// Distância a partir da qual o painel fecha; um gesto rápido fecha com menos.
const DRAG_PX = 80;
const FLICK_PX = 20;
const FLICK_SPEED = 0.5;

// Arrastar um painel para baixo para o fechar. `drag` é quanto o painel já desceu.
// `handlers` vai no topo do painel; `contentHandlers` vai no conteúdo e só pega quando a lista está no início,
// para não roubar o deslizar.
export function useDragToClose(close: () => void, enabled = true) {
  const drag = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const latest = useRef({ close, enabled });
  useEffect(() => {
    latest.current = { close, enabled };
  });

  // Criados uma só vez: se o ecrã atualizar a meio de um arrasto, o gesto continua de onde ia.
  // eslint-disable-next-line react-hooks/refs -- os gestos só leem a ref quando o dedo mexe, nunca ao desenhar
  const [responders] = useState(() => {
    const create = (canStart: () => boolean) =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => latest.current.enabled && g.dy > 6 && g.dy > Math.abs(g.dx) && canStart(),
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => drag.set(Math.max(g.dy, 0)),
        onPanResponderRelease: (_e, g) => {
          if (latest.current.enabled && (g.dy > DRAG_PX || (g.dy > FLICK_PX && g.vy > FLICK_SPEED))) latest.current.close();
          else drag.set(withSpring(0, SPRING_SHEET));
        },
        onPanResponderTerminate: () => drag.set(withSpring(0, SPRING_SHEET)),
      }).panHandlers;
    return { handlers: create(() => true), contentHandlers: create(() => scrollY.get() <= 0) };
  });

  return {
    drag,
    scrollY,
    ...responders,
    // Sem ressalto: no início da lista, puxar para baixo move o painel.
    scrollProps: {
      bounces: false,
      overScrollMode: 'never' as const,
      scrollEventThrottle: 16,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => scrollY.set(e.nativeEvent.contentOffset.y),
    },
  };
}
