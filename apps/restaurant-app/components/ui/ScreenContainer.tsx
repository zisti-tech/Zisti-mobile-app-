import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { RESTAURANT_COLORS } from '../../theme/tokens';

interface ScreenContainerProps {
  children: React.ReactNode;
  edges?: Edge[];
  keyboardAware?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  edges = ['top'],
  keyboardAware = false,
  style,
}) => {
  return (
    <SafeAreaView style={[styles.container, style]} edges={edges}>
      {keyboardAware ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {children}
        </KeyboardAvoidingView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: RESTAURANT_COLORS.background,
  },
  flex: {
    flex: 1,
  },
});
