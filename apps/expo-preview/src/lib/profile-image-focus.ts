import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

// Hidden stack/tab screens should not keep decoding profile animations.
export function useProfileImageFocus() {
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  return focused;
}
