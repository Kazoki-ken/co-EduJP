import * as Apple from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
export function AppleAuthButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  const [available, setAvailable] = useState(false);
  useEffect(() => { let active = true; void Apple.isAvailableAsync().then(value => { if (active) setAvailable(value); }).catch(() => {}); return () => { active = false; }; }, []);
  if (!available) return null;
  return <View pointerEvents={busy ? 'none' : 'auto'} accessibilityState={{ disabled: busy, busy }} style={{ opacity: busy ? 0.6 : 1 }}>
    <Apple.AppleAuthenticationButton buttonType={Apple.AppleAuthenticationButtonType.CONTINUE} buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK} cornerRadius={24} style={{ height: 48, width: '100%' }} onPress={onPress} />
    {busy ? <View pointerEvents="none" style={{ position: 'absolute', right: 18, top: 14 }}><ActivityIndicator color="#FFFFFF" size="small" /></View> : null}
  </View>;
}
