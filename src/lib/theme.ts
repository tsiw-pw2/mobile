// Design system partilhado com o frontend web (tsiw-pw2/web):
// paleta Tailwind (neutral + blue), tipografia Inter, sombras e etiquetas do `style.css` e `tableValueBadge.ts`.

// --- Paleta base (valores Tailwind v4 em hex) ---

export const palette = {
  white: '#FFFFFF',
  neutral50: '#FAFAFA',
  neutral100: '#F5F5F5',
  neutral200: '#E5E5E5',
  neutral300: '#D4D4D4',
  neutral400: '#A3A3A3',
  neutral500: '#737373',
  neutral600: '#525252',
  neutral700: '#404040',
  neutral800: '#262626',
  neutral900: '#171717',
  neutral950: '#0A0A0A',
  blue50: '#EFF6FF',
  blue100: '#DBEAFE',
  blue500: '#3B82F6',
  blue600: '#2563EB',
  blue700: '#1D4ED8',
  red50: '#FEF2F2',
  red500: '#EF4444',
  red600: '#DC2626',
  emerald600: '#059669',
  amber700: '#B45309',
  teal600: '#0D9488',
  // Cores da marca (LogoMark do web)
  brandSky: '#56BEEE',
  brandGreen: '#42DA54',
};

// --- Tokens semânticos usados pelos ecrãs ---

export const colors = {
  primary: palette.blue600,
  primaryDark: palette.blue700,
  primarySoft: palette.blue50,
  teal: palette.teal600,
  sand: '#FEF3C7',
  background: palette.white,
  surface: palette.white,
  surfaceMuted: palette.neutral50,
  border: palette.neutral200,
  text: palette.neutral950,
  textSoft: palette.neutral600,
  muted: palette.neutral500,
  success: palette.emerald600,
  warning: palette.amber700,
  danger: palette.red600,
  focus: palette.blue500,
  chrome: palette.neutral950,
  chromeBorder: palette.neutral900,
  chromeMuted: palette.neutral400,
};

// --- Gradientes dos botões (Button.vue) ---

export const gradients = {
  primary: 'linear-gradient(180deg, #008BF8 0%, #2A4DEB 100%)',
  secondary: `linear-gradient(180deg, ${palette.white} 0%, ${palette.neutral50} 100%)`,
  danger: 'linear-gradient(180deg, #EF233C 0%, #D90429 100%)',
};

// --- Sombras (style.css: shadow-card, input-shadow, shadow-btn-*) ---

export const shadows = {
  card: `0px 2px 3px 0px rgba(0, 0, 0, 0.06), 0px 1px 2px 0px rgba(0, 0, 0, 0.24), 0px 0px 0px 1px ${palette.neutral200}`,
  input: `0px 1px 2px 0px rgba(0, 0, 0, 0.24), 0px 0px 0px 1px ${palette.neutral200}`,
  inputFocus: `0px 0px 0px 1.5px ${palette.blue500}`,
  inputError: `0px 0px 0px 1.5px ${palette.red500}`,
  btnPrimary:
    '0px 1px 2px 0px rgba(28, 78, 244, 0.24), inset 0px -1px 0px 0px rgba(0, 0, 0, 0.16), inset 0px 1px 0px 0px rgba(255, 255, 255, 0.24)',
  btnSecondary: `inset 0px 1px 1px 0px ${palette.white}, 0px 1px 1px 0px rgba(0, 0, 0, 0.06), 0px 1px 2px 0px rgba(0, 0, 0, 0.24), 0px 0px 0px 1px ${palette.neutral200}`,
  btnDanger:
    '0px 1px 2px 0px rgba(243, 76, 57, 0.24), inset 0px -1px 0px 0px rgba(0, 0, 0, 0.16), inset 0px 1px 0px 0px rgba(255, 255, 255, 0.24)',
  navActive: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.12), 0px 1px 2px 0px rgba(10, 10, 10, 0.24)',
};

// --- Etiquetas (tableValueBadge.ts: fundo 100 + texto 800) ---

export const tones = {
  neutral: { bg: '#F5F5F5', fg: '#404040' },
  emerald: { bg: '#D1FAE5', fg: '#065F46' },
  amber: { bg: '#FEF3C7', fg: '#78350F' },
  sky: { bg: '#E0F2FE', fg: '#075985' },
  teal: { bg: '#CCFBF1', fg: '#115E59' },
  red: { bg: '#FEE2E2', fg: '#991B1B' },
  violet: { bg: '#EDE9FE', fg: '#5B21B6' },
  indigo: { bg: '#E0E7FF', fg: '#3730A3' },
} as const;

export type Tone = keyof typeof tones;

// --- Tipografia (Inter 400/500/600/700, como no web) ---

export const fonts = { family: 'Inter' };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// Web: rounded-sm (badges), rounded-lg (inputs/botões), rounded-2xl (painéis)
export const radius = { xs: 4, sm: 8, md: 8, lg: 16, pill: 999 };
