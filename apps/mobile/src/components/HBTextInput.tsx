import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
  type NativeSyntheticEvent,
  type TargetedEvent,
} from 'react-native';
import { colors } from '../theme/colors';
import { Glyph } from './Glyph';

export interface HBTextInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helperText?: string;
  required?: boolean;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  testID?: string;
}

export type TextInputInstance = React.ComponentRef<typeof TextInput>;

export const HBTextInput = React.memo(
  React.forwardRef<TextInputInstance, HBTextInputProps>(function HBTextInput(
    {
      label,
      error,
      helperText,
      required = false,
      containerStyle,
      inputStyle,
      secureTextEntry,
      testID = 'hb-text-input',
      onFocus,
      onBlur,
      ...rest
    },
    ref
  ) {
    const [isFocused, setIsFocused] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const localInputRef = useRef<TextInputInstance | null>(null);

    // Merge forwarded ref and local ref
    const setRefs = useCallback(
      (node: TextInputInstance | null) => {
        localInputRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref && 'current' in ref) {
          (ref as React.MutableRefObject<TextInputInstance | null>).current = node;
        }
      },
      [ref]
    );

    const isSecure = secureTextEntry && !isPasswordVisible;

    const getBorderColor = (): string => {
      if (error) return colors.status.error;
      if (isFocused) return colors.primary.DEFAULT;
      return colors.border;
    };

    const handleFocus = useCallback(
      (e: NativeSyntheticEvent<TargetedEvent>) => {
        setIsFocused(true);
        onFocus?.(e);
      },
      [onFocus]
    );

    const handleBlur = useCallback(
      (e: NativeSyntheticEvent<TargetedEvent>) => {
        setIsFocused(false);
        onBlur?.(e);
      },
      [onBlur]
    );

    const handleTogglePassword = useCallback(() => {
      setIsPasswordVisible((prev) => !prev);
    }, []);

    return (
      <View style={[styles.wrapper, containerStyle]}>
        {label ? (
          <View style={styles.labelRow}>
            <Text style={styles.label} testID={`${testID}-label`}>
              {label}
              {required && <Text style={styles.requiredMark}> *</Text>}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.inputContainer,
            { borderColor: getBorderColor() },
            isFocused ? styles.inputFocused : null,
            error ? styles.inputError : null,
          ]}
        >
          <TextInput
            ref={setRefs}
            style={[styles.input, inputStyle]}
            placeholderTextColor={colors.text.muted}
            secureTextEntry={isSecure}
            onFocus={handleFocus}
            onBlur={handleBlur}
            testID={testID}
            accessibilityLabel={label || rest.placeholder}
            {...rest}
          />

          {secureTextEntry ? (
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={handleTogglePassword}
              accessibilityRole="button"
              accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
              testID={`${testID}-toggle-visibility`}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Glyph style={styles.eyeText}>{isPasswordVisible ? '🙈' : '👁️'}</Glyph>
            </TouchableOpacity>
          ) : null}
        </View>

        {error ? (
          <Text style={styles.errorText} testID={`${testID}-error`}>
            {error}
          </Text>
        ) : helperText ? (
          <Text style={styles.helperText} testID={`${testID}-helper`}>
            {helperText}
          </Text>
        ) : null}
      </View>
    );
  })
);

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.charcoal.DEFAULT,
  },
  requiredMark: {
    color: colors.status.error,
    fontWeight: '700',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputFocused: {
    borderColor: colors.primary.DEFAULT,
    // iOS shadow only - elevation MUST remain 0 on Android to prevent focus displacement loop
    ...Platform.select({
      ios: {
        shadowColor: colors.primary.DEFAULT,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.12,
        shadowRadius: 3,
      },
      android: {
        elevation: 0,
      },
      default: {},
    }),
  },
  inputError: {
    backgroundColor: '#FEF2F2',
    borderColor: colors.status.error,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.text.primary,
    paddingVertical: 10,
  },
  eyeButton: {
    padding: 6,
    marginLeft: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeText: {
    fontSize: 18,
  },
  errorText: {
    marginTop: 5,
    fontSize: 12,
    color: colors.status.error,
    fontWeight: '500',
  },
  helperText: {
    marginTop: 5,
    fontSize: 12,
    color: colors.text.secondary,
  },
});

export default HBTextInput;
