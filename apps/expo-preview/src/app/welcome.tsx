import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BrandMark } from '../components/brand-mark';
import { PrimaryButton } from '../components/ui';
import { useTheme, type ThemeColors } from '../lib/theme';
import { markWelcomeSeen, saveWelcomeAnswers } from '../lib/welcome';

const goals = ['JLPT imtihoni', 'Anime va manga', 'Sayohat', 'Ish va karyera'];
const minutes = [5, 10, 20, 30];
/** The same choices in onboarding's ids, so the answers can be sent with it. */
const GOAL_IDS: Record<string, string> = { 'JLPT imtihoni': 'jlpt', 'Anime va manga': 'anime', Sayohat: 'travel', 'Ish va karyera': 'work' };

export default function WelcomeScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState('JLPT imtihoni');
  const [daily, setDaily] = useState(10);
  const [transitioning, setTransitioning] = useState(false);
  const stageOpacity = useRef(new Animated.Value(0)).current;
  const stageX = useRef(new Animated.Value(34)).current;
  const reveals = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    stageOpacity.setValue(0);
    stageX.setValue(34);
    reveals.forEach(value => value.setValue(0));
    const revealAnimations = reveals.map(value => Animated.spring(value, {
      toValue: 1,
      damping: 15,
      stiffness: 150,
      mass: 0.75,
      useNativeDriver: true,
    }));
    Animated.parallel([
      Animated.timing(stageOpacity, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(stageX, { toValue: 0, damping: 18, stiffness: 150, mass: 0.7, useNativeDriver: true }),
      Animated.stagger(85, revealAnimations),
    ]).start();
  }, [step, reveals, stageOpacity, stageX]);

  // Only what the learner actually chose is kept: skipping early saves nothing,
  // so onboarding still asks.
  async function finish(completed = false) {
    await saveWelcomeAnswers({ ...(step >= 3 ? { goal: GOAL_IDS[goal] } : {}), ...(completed ? { time: String(daily) } : {}) });
    await markWelcomeSeen();
    router.replace('/');
  }
  function next() {
    if (transitioning) return;
    if (step === 3) { void finish(true); return; }
    setTransitioning(true);
    Animated.parallel([
      Animated.timing(stageOpacity, { toValue: 0, duration: 170, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(stageX, { toValue: -26, duration: 190, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      setTransitioning(false);
      setStep(value => value + 1);
    });
  }
  const revealStyle = (index: number) => ({ opacity: reveals[index], transform: [{ translateY: reveals[index].interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, { scale: reveals[index].interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] });
  return <SafeAreaView style={styles.root}><AppBackground /><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.top}><View style={styles.brand}><BrandMark size={24} /><Text style={styles.brandText}>KitsuGO</Text></View><Pressable accessibilityRole="button" accessibilityLabel="O‘tkazib yuborish" onPress={() => void finish()}><Text style={styles.skip}>O‘tkazib yuborish</Text></Pressable></View>
    <View style={styles.progress}>{[0, 1, 2, 3].map(index => <View key={index} style={[styles.progressLine, index <= step && styles.progressActive]} />)}</View>
    <Animated.View style={[styles.stage, { opacity: stageOpacity, transform: [{ translateX: stageX }] }]}>
      <Text style={styles.eyebrow}>YAPON TILI SARI BIRINCHI QADAM</Text>
      {step === 0 ? <><Text style={styles.title}>Har bir yangi so‘z — yangi imkoniyat.</Text><Text style={styles.subtitle}>Kartochka, qisqa mashq va takrorlashni bitta joyda sinab ko‘ring.</Text><Animated.View style={revealStyle(0)}><View style={styles.preview}><Text style={styles.previewLabel}>NAMUNA KARTOCHKA</Text><Text style={styles.japanese}>桜</Text><Text style={styles.reading}>さくら · sakura</Text><View style={styles.previewDivider} /><Text style={styles.meaning}>Gilos guli</Text></View></Animated.View></> : null}
      {step === 1 ? <><Text style={styles.title}>Kichik qadamlar yig‘ilib boradi.</Text><Text style={styles.subtitle}>Quyidagi ko‘rsatkichlar ilovadagi profil qanday ko‘rinishini namoyish etadi.</Text><View style={styles.stats}>{([['flame','7','kunlik seriya'],['book','42','yangi so‘z'],['sparkles','180','XP namuna']] as const).map(([icon,value,label], index) => <Animated.View key={label} style={[styles.stat, revealStyle(index)]}><Ionicons name={icon} size={25} color={colors.primary} /><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></Animated.View>)}</View><Animated.Text style={[styles.sample, revealStyle(3)]}>Namuna ma’lumotlar. Shaxsiy natijangiz mashqlarga bog‘liq.</Animated.Text></> : null}
      {step === 2 ? <><Text style={styles.title}>Sizga nima uchun yapon tili kerak?</Text><Text style={styles.subtitle}>Maqsadingizni tanlang. Uni keyinroq ham o‘zgartira olasiz.</Text><View style={styles.choices}>{goals.map((item, index) => <Animated.View key={item} style={revealStyle(index)}><Pressable accessibilityRole="radio" accessibilityState={{ checked: goal === item }} onPress={() => setGoal(item)} style={[styles.choice, goal === item && styles.choiceSelected]}><Text style={[styles.choiceText, goal === item && styles.choiceTextSelected]}>{item}</Text><Ionicons name={goal === item ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={goal === item ? colors.primary : colors.muted} /></Pressable></Animated.View>)}</View></> : null}
      {step === 3 ? <><Text style={styles.title}>O‘zingizga mos ritmni tanlang.</Text><Text style={styles.subtitle}>Kuniga necha daqiqa ajratishni xohlaysiz?</Text><View style={styles.minutes}>{minutes.map((item, index) => <Animated.View key={item} style={[styles.minute, revealStyle(index)]}><Pressable accessibilityRole="radio" accessibilityState={{ checked: daily === item }} onPress={() => setDaily(item)} style={[styles.minuteButton, daily === item && styles.choiceSelected]}><Text style={[styles.minuteValue, daily === item && styles.choiceTextSelected]}>{item}</Text><Text style={styles.minuteLabel}>daqiqa</Text></Pressable></Animated.View>)}</View><Animated.View style={[styles.projection, revealStyle(3)]}><Ionicons name="sparkles-outline" size={24} color={colors.accent} /><Text style={styles.projectionText}>Kuniga {daily} daqiqa bilan haftasiga taxminan {daily * 7} daqiqa mashq qilasiz. {goal} uchun shu ritm bilan boshlang.</Text></Animated.View><Text style={styles.sample}>Bu o‘quv rejasi namunasi; aniq daraja va natija kafolatlanmaydi.</Text></> : null}
    </Animated.View>
    <View style={styles.footer}><PrimaryButton title={step === 3 ? 'Hisob ochish yoki kirish' : 'Davom etish'} icon="arrow-forward" onPress={next} /></View>
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
 root:{flex:1,backgroundColor:colors.background},content:{flexGrow:1,paddingHorizontal:22,paddingTop:16,paddingBottom:28,maxWidth:560,width:'100%',alignSelf:'center'},
 top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brand:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8},brandText:{fontWeight:'900',color:colors.primary,fontSize:15},skip:{color:colors.muted,fontWeight:'700',padding:10},
 progress:{flexDirection:'row',gap:7,marginTop:26,marginBottom:39},progressLine:{height:5,flex:1,borderRadius:4,backgroundColor:colors.border},progressActive:{backgroundColor:colors.primary},stage:{width:'100%'},eyebrow:{color:colors.primary,fontWeight:'900',fontSize:11,letterSpacing:1.5,marginBottom:12},title:{fontSize:32,lineHeight:38,fontWeight:'900',letterSpacing:-0.5,color:colors.text},subtitle:{fontSize:15,lineHeight:22,color:colors.secondary,marginTop:12,marginBottom:27},
 preview:{minHeight:255,backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:28,alignItems:'center',justifyContent:'center',padding:25},previewLabel:{fontSize:10,letterSpacing:2,color:colors.muted,fontWeight:'800'},japanese:{fontSize:70,fontWeight:'800',color:colors.text,marginTop:8},reading:{fontSize:15,color:colors.primary,fontWeight:'700'},previewDivider:{height:1,width:'75%',backgroundColor:colors.border,marginVertical:20},meaning:{fontSize:25,fontWeight:'800',color:colors.text},
 stats:{flexDirection:'row',gap:8},stat:{flex:1,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:20,paddingVertical:18,alignItems:'center',gap:4},statIcon:{fontSize:25},statValue:{fontSize:24,fontWeight:'900',color:colors.text},statLabel:{fontSize:10,color:colors.muted,textAlign:'center'},sample:{fontSize:11,lineHeight:16,color:colors.muted,textAlign:'center',marginTop:15},
 choices:{gap:10},choice:{minHeight:62,borderRadius:18,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,paddingHorizontal:17,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},choiceSelected:{borderColor:colors.primary,backgroundColor:colors.surfaceSoft},choiceText:{fontSize:15,fontWeight:'700',color:colors.text},choiceTextSelected:{color:colors.primary},
 minutes:{flexDirection:'row',gap:8},minute:{flex:1},minuteButton:{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:18,alignItems:'center',paddingVertical:15},minuteValue:{fontSize:22,fontWeight:'900',color:colors.text},minuteLabel:{color:colors.muted,fontSize:11},projection:{marginTop:24,padding:18,borderRadius:18,backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,flexDirection:'row',gap:12},projectionText:{flex:1,color:colors.text,lineHeight:21,fontSize:14},
 footer:{marginTop:'auto',paddingTop:30,gap:8},
});
