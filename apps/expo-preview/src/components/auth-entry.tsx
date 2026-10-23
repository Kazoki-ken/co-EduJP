import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from './app-background';
import { BrandMark } from './brand-mark';
import { ConsentNotice } from './privacy-consent';
import { Field, Notice, PrimaryButton } from './ui';
import { api, jsonBody } from '../lib/api';
import { useAuth } from '../lib/auth';
import { getGoogleIdToken } from '../lib/google-signin';
import { getAppleProof } from '../lib/apple-signin';
import { AppleAuthButton } from './apple-auth-button';
import { useTheme, type ThemeColors } from '../lib/theme';

export function AuthEntry() {
  const { colors, styles } = useTheme(createStyles);
  const { login, googleLogin, appleLogin } = useAuth();
  // 'login' is a username + password form for staff and store review accounts.
  const [method, setMethod] = useState<'phone' | 'login'>('phone');
  const [phone, setPhone] = useState('+998');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const googleInFlight = useRef(false);
  const [error, setError] = useState('');
  const screenOpacity = useRef(new Animated.Value(0)).current;
  const screenY = useRef(new Animated.Value(22)).current;
  const formOpacity = useRef(new Animated.Value(1)).current;
  const formY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(screenOpacity, { toValue: 1, duration: 330, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(screenY, { toValue: 0, damping: 18, stiffness: 140, mass: 0.8, useNativeDriver: true }),
    ]).start();
  }, [screenOpacity, screenY]);

  useEffect(() => {
    formOpacity.setValue(0);
    formY.setValue(12);
    Animated.parallel([
      Animated.timing(formOpacity, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(formY, { toValue: 0, damping: 18, stiffness: 170, mass: 0.7, useNativeDriver: true }),
    ]).start();
  }, [method, formOpacity, formY]);


  async function submitGoogle() {
    if (googleInFlight.current || busy) return;
    googleInFlight.current = true;
    setGoogleBusy(true); setBusy(true); setError('');
    try {
      const idToken = await getGoogleIdToken();
      if (!idToken) return;
      const needsUsername = await googleLogin(idToken);
      router.replace(needsUsername ? '/complete-google-profile' : '/(tabs)');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Google orqali kirib bo‘lmadi.'); }
    finally { googleInFlight.current = false; setGoogleBusy(false); setBusy(false); }
  }

  async function submitApple() {
    if (googleInFlight.current || busy) return;
    googleInFlight.current = true; setBusy(true); setError('');
    try {
      const proof = await getAppleProof(); if (!proof) return;
      const needsUsername = await appleLogin(proof);
      router.replace(needsUsername ? '/complete-google-profile' : '/(tabs)');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Apple orqali kirib bo‘lmadi.'); }
    finally { googleInFlight.current = false; setBusy(false); }
  }

  async function submitPhone() {
    const digits = phone.replace(/\D/g, '');
    if (!/^998\d{9}$/.test(digits)) { setError('Telefon raqamini +998 bilan to‘liq kiriting.'); return; }
    const normalized = `+${digits}`;
    setBusy(true); setError('');
    try {
      const result = await api<{ exists: boolean }>('/auth/phone/check', jsonBody({ phone: normalized }), false);
      router.push({ pathname: '/register-phone', params: { phone: normalized, ...(result.exists ? { mode: 'login' } : {}) } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Telefon tekshiruvi ishlamadi.'); }
    finally { setBusy(false); }
  }

  async function submitLogin() {
    const name = username.trim();
    if (!name) { setError('Loginni kiriting.'); return; }
    if (!password) { setError('Parolni kiriting.'); return; }
    setBusy(true); setError('');
    try {
      await login(name, password);
      router.replace('/(tabs)');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Kirib bo‘lmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView style={styles.root}><AppBackground /><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Animated.View style={[styles.animatedContent, { opacity: screenOpacity, transform: [{ translateY: screenY }] }]}>
      <View style={styles.brand}><BrandMark size={24} /><Text style={styles.brandText}>KitsuGO</Text></View>
      <Text style={styles.title}>KitsuGO’ga xush kelibsiz</Text>
      <View style={styles.social}>
        <AppleAuthButton busy={busy} onPress={() => void submitApple()} />
        {(Platform.OS !== 'ios' || !!process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) && <Pressable accessibilityRole="button" accessibilityLabel="Google orqali kirish" accessibilityState={{ disabled: busy, busy: googleBusy }} disabled={busy} onPress={() => void submitGoogle()} style={({ pressed }) => [styles.googleButton, (pressed || busy) && styles.googlePressed]}>{googleBusy ? <ActivityIndicator color="#1F1F1F" /> : <><View style={styles.googleLogoClip}><Image accessible={false} source={require('../../assets/google-signin-icon.png')} style={styles.googleLogo} /></View><Text style={styles.googleText}>Google orqali kirish</Text></>}</Pressable>}
      </View>
      <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerText}>yoki telefon raqam</Text><View style={styles.line} /></View>
      {error ? <Notice message={error} /> : null}
      <Animated.View style={{ opacity: formOpacity, transform: [{ translateY: formY }] }}>
      {method === 'phone' ? <View style={styles.phoneForm}>
        <Field label="Telefon raqam" icon="call-outline" value={phone} onChangeText={value => { setPhone(value); setError(''); }} placeholder="+998 90 123 45 67" keyboardType="phone-pad" textContentType="telephoneNumber" />
        <View style={styles.phoneAction}><PrimaryButton title="Keyingi" icon="arrow-forward" busy={busy} onPress={() => void submitPhone()} /></View>
      </View> : <View style={styles.form}>
        <Field label="Login" icon="person-outline" value={username} onChangeText={setUsername} placeholder="Foydalanuvchi nomi" autoCapitalize="none" autoCorrect={false} textContentType="username" />
        <Field label="Parol" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="Parol" secureTextEntry={!showPassword} textContentType="password" returnKeyType="go" onSubmitEditing={() => void submitLogin()} rightAccessory={<Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'} onPress={() => setShowPassword(value => !value)} style={({ pressed }) => [styles.eye, pressed && styles.eyePressed]}><Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.muted} /></Pressable>} />
        <PrimaryButton title="Kirish" icon="arrow-forward" busy={busy} onPress={() => void submitLogin()} />
      </View>}
      </Animated.View>
      <Pressable accessibilityRole="button" onPress={() => { setMethod(method === 'phone' ? 'login' : 'phone'); setError(''); }} style={styles.textLink}><Text style={styles.textLinkLabel}>{method === 'phone' ? 'Login bilan kirish' : 'Telefon bilan kirish'}</Text></Pressable>
      <Text style={styles.sessionNote}>Bir akkauntda bir vaqtning o‘zida bitta qurilma ishlaydi. Boshqa qurilmada kirsangiz, avvalgisidan avtomatik chiqiladi.</Text>
      <View style={styles.consent}><ConsentNotice /></View>
      </Animated.View>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
 root:{flex:1,backgroundColor:colors.background},flex:{flex:1},content:{flexGrow:1,paddingHorizontal:22,paddingTop:34,paddingBottom:30,maxWidth:520,width:'100%',alignSelf:'center'},animatedContent:{flexGrow:1,width:'100%'},
 brand:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8,marginBottom:29},brandText:{color:colors.primary,fontWeight:'900',fontSize:15},title:{color:colors.text,fontSize:30,fontWeight:'900',marginBottom:28},consent:{marginTop:22},
 googleButton:{minHeight:48,borderRadius:24,borderWidth:1,borderColor:'#747775',backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:12},googlePressed:{opacity:0.65},googleText:{color:'#1F1F1F',fontSize:14,fontWeight:'500'},
 social:{gap:10},locked:{minHeight:57,borderRadius:17,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,opacity:0.62},lockedText:{color:colors.secondary,fontSize:14,fontWeight:'800'},googleLogoClip:{width:20,height:20,overflow:'hidden'},googleLogo:{width:40,height:40,marginLeft:-10,marginTop:-10},divider:{flexDirection:'row',alignItems:'center',gap:10,marginVertical:23},line:{flex:1,height:1,backgroundColor:colors.border},dividerText:{color:colors.muted,fontSize:12},
 switch:{flexDirection:'row',backgroundColor:colors.surfaceSoft,borderRadius:15,padding:4,marginBottom:18},switchItem:{flex:1,minHeight:40,alignItems:'center',justifyContent:'center',borderRadius:12},switchActive:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},switchText:{color:colors.muted,fontWeight:'800'},switchTextActive:{color:colors.primary},
 form:{gap:16},textLink:{alignSelf:'center',paddingVertical:10,paddingHorizontal:12,marginTop:6},textLinkLabel:{color:colors.primary,fontSize:13,fontWeight:'700'},phoneForm:{width:'100%'},passwordSlot:{overflow:'hidden',gap:10,paddingTop:14},phoneAction:{marginTop:16},existing:{color:colors.primary,fontSize:13,fontWeight:'700',lineHeight:19},eye:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center'},eyePressed:{backgroundColor:colors.surfaceSoft},sessionNote:{color:colors.muted,fontSize:12,lineHeight:18,textAlign:'center',marginTop:18},
});
