import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Appearance, Platform, View } from 'react-native';
import { ThemeContext, darkColors, lightColors, type ThemeMode } from './theme';

const THEME_KEY = 'edujp.appearance';
async function readMode(): Promise<ThemeMode> {
  try {
    const stored = Platform.OS === 'web' ? localStorage.getItem(THEME_KEY) : await SecureStore.getItemAsync(THEME_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch { return 'light'; }
}
async function writeMode(mode: ThemeMode): Promise<void> {
  if (Platform.OS === 'web') localStorage.setItem(THEME_KEY, mode);
  else await SecureStore.setItemAsync(THEME_KEY, mode);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, updateMode] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const writes = useRef(Promise.resolve());
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    void readMode().then(saved => { if (active) { updateMode(saved); setReady(true); } });
    return () => { active = false; };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    updateMode(next);
    setStorageError(null);
    const request = ++revision.current;
    // Serialize saves so a quick double toggle always persists the latest choice.
    writes.current = writes.current.catch(() => {}).then(() => writeMode(next)).catch(() => {
      if (request === revision.current) setStorageError('Rejim saqlanmadi. Ilova qayta ochilganda standart oq rejim ishlatilishi mumkin.');
    });
  }, []);

  const value = useMemo(() => ({ mode, colors: mode === 'dark' ? darkColors : lightColors, setMode, storageError }), [mode, setMode, storageError]);
  useEffect(() => {
    if (Platform.OS !== 'web') { Appearance.setColorScheme(mode); return; }
    document.documentElement.style.colorScheme = mode;
    document.body.style.backgroundColor = value.colors.background;
  }, [mode, value.colors.background]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: lightColors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={lightColors.primary} /></View>;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
