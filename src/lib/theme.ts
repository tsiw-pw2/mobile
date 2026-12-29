// Design system da Mariva (página "Design System" do Figma). Mudar aqui muda a app inteira.

export const palette = {
  white: '#FFFFFF',
  neutral50: '#FAFAFA',
  neutral100: '#F5F5F5',
  neutral200: '#E5E5E5',
  neutral300: '#D4D4D4',
  neutral400: '#A1A1A1',
  neutral500: '#737373',
  neutral600: '#525252',
  neutral700: '#404040',
  neutral800: '#262626',
  neutral900: '#171717',
  neutral950: '#0A0A0A',
  brand100: '#E1F2FF',
  brand600: '#0068C6',
  sky: '#5CBCFF',
  sun100: '#FFF2D4',
  sun: '#FFC64A',
  sun800: '#7A4B00',
  sand: '#FFE8B8',
  coral100: '#FFE8E0',
  coral200: '#FFD1C3',
  coral: '#FF5A30',
  coral600: '#C42B0A',
  green100: '#DDF8EA',
  green: '#14CC7C',
  green700: '#00713F',
};

export const colors = {
  background: palette.white,
  surface: palette.neutral100,
  text: palette.neutral900,
  textSoft: palette.neutral600,
  // Marcas de posição sobre neutral100: 4,5:1 ou mais.
  placeholder: palette.neutral600,
  action: palette.neutral900,
  link: palette.brand600,
  success: palette.green700,
  danger: palette.coral600,
  backdrop: 'rgba(23, 23, 23, 0.5)',
};

export const shadows = {
  // Tudo o que flutua sobre o mapa: folhas, pesquisa, barra e botões redondos.
  elevated: '0px 2px 16px 0px rgba(23, 23, 23, 0.16)',
  sheet: '0px -4px 24px 0px rgba(23, 23, 23, 0.16)',
};

// Etiquetas: fundo claro e texto escuro da mesma cor.
export const tones = {
  neutral: { bg: palette.neutral200, fg: palette.neutral700 },
  sky: { bg: palette.brand100, fg: '#00539E' },
  sun: { bg: palette.sun100, fg: palette.sun800 },
  coral: { bg: palette.coral100, fg: palette.coral600 },
  green: { bg: palette.green100, fg: palette.green700 },
} as const;

export type Tone = keyof typeof tones;

export const fonts = { family: 'Inter' };

const medium = { fontWeight: '500' } as const;

export const type = {
  number: { ...medium, fontSize: 48, lineHeight: 52, letterSpacing: -0.96 },
  title: { ...medium, fontSize: 32, lineHeight: 36, letterSpacing: -0.64 },
  heading: { ...medium, fontSize: 24, lineHeight: 28, letterSpacing: -0.48 },
  subheading: { ...medium, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 },
  label: { ...medium, fontSize: 18, lineHeight: 24, letterSpacing: -0.36 },
  body: { fontSize: 16, lineHeight: 24 },
  bodyMedium: { ...medium, fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  smallMedium: { ...medium, fontSize: 14, lineHeight: 20 },
  caption: { ...medium, fontSize: 12, lineHeight: 16 },
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { md: 16, lg: 24, card: 28, sheet: 32, sheetBottom: 44, pill: 999 };

// Altura dos botões e dos campos de texto.
export const CONTROL_HEIGHT = 52;

// Maior corpo de letra em que `text` cabe numa linha com esta largura (letra média, largura estimada por carácter).
export const fitFont = (text: string, width: number, max: number) => {
  const fontSize = Math.min(max, Math.floor(width / (Math.max(text.length, 1) * 0.58)));
  return { fontSize, lineHeight: Math.round(fontSize * 1.12), letterSpacing: fontSize * -0.03 };
};
