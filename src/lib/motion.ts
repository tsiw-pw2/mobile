// Molas e tempos partilhados, para a app inteira se mover da mesma forma.
// O Reanimated respeita por defeito a opção "Reduzir movimento" do sistema.

// Respostas ao toque e indicadores: rápidas, com um ligeiro ressalto.
export const SPRING_SNAPPY = { damping: 24, stiffness: 340, mass: 0.9 };
// Painéis e mudanças de altura: mais calmas.
export const SPRING_SHEET = { damping: 30, stiffness: 280, mass: 1 };

export const STAGGER_MS = 40;
