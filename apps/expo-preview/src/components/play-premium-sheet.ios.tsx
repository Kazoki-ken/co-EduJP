import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useState, type ComponentType } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import type { ApplePremiumProps } from './apple-premium-store';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';

export function PlayPremiumSheet(props: ApplePremiumProps) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [Store, setStore] = useState<ComponentType<ApplePremiumProps> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!props.visible || Store || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
    let active = true;
    void import('./apple-premium-store').then(module => { if (active) setStore(() => module.ApplePremiumStore); }).catch(() => { if (active) setError('App Store to‘lov moduli ochilmadi. Ilovani qayta oching.'); });
    return () => { active = false; };
  }, [props.visible, Store]);
  if (Store && user) return <Store key={user.id} {...props} />;
  return <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}><View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.7)' }}><View style={{ backgroundColor: colors.surface, padding: 24, borderRadius: 20, gap: 20 }}><Text style={{ color: colors.text }}>{error || (Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? 'App Store to‘lovlarini KitsuGO’ning TestFlight yoki iPhone buildida tekshiring.' : 'App Store ulanmoqda…')}</Text><Pressable onPress={props.onClose}><Text style={{ color: colors.primary }}>Yopish</Text></Pressable></View></View></Modal>;
}
