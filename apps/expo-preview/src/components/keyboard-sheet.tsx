import { useTheme, type ThemeColors, themeColor } from '../lib/theme';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Keep library forms above the keyboard and scrollable on shorter screens. */
export function KeyboardSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const { styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [webKeyboardInset, setWebKeyboardInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const update = () => setWebKeyboardInset(viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0);
    update();
    viewport.addEventListener('resize', update); viewport.addEventListener('scroll', update);
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update); };
  }, [visible]);

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView
      testID="keyboard-sheet"
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
      keyboardVerticalOffset={0}
      style={[styles.overlay, Platform.OS === 'web' && { paddingBottom: webKeyboardInset }]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: themeColor(colors, 'rgba(28,25,23,0.4)') },
  scroll: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'flex-end' },
});
