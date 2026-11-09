import type { ComponentProps } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';
import { colors, fonts } from '@/lib/theme';

// Texto base da app com a tipografia do web (Inter). O `fontWeight` escolhe o peso carregado.
// Em React 19 o `ref` chega como prop normal, por isso não é preciso forwardRef.
export function Text({ style, ...props }: ComponentProps<typeof RNText>) {
  return <RNText style={[{ fontFamily: fonts.family, color: colors.text }, style]} {...props} />;
}

export function TextInput({ style, ...props }: ComponentProps<typeof RNTextInput>) {
  return (
    <RNTextInput
      selectionColor={colors.focus}
      cursorColor={colors.focus}
      style={[{ fontFamily: fonts.family }, style]}
      {...props}
    />
  );
}
