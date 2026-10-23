import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { CourseLandscape } from '../components/course-landscape';
import { useTheme } from '../lib/theme';

export default function VideoCourseScreen(){
  const {colors,mode}=useTheme();
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:colors.background}}><BackHeader title="N5 video darslar tarifi"/>
    <ScrollView testID="video-course-tariff" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={mode==='dark'?['#3E3928','#292A1E']:['#FFF2CF','#F3F5DD']} style={styles.hero}><Text style={styles.tag}>N5 SAYOHAT PASS</Text><CourseLandscape kind="finish" width={240} height={180}/><Text style={[styles.title,{color:colors.text}]}>Yangi tilga yo‘l oching</Text><Text style={[styles.subtitle,{color:colors.muted}]}>Birinchi salomdan N5 cho‘qqisigacha</Text></LinearGradient>
      <View style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]}>
        <View style={styles.cardHeading}><Ionicons name="ticket" color="#B39548" size={30}/><View><Text style={[styles.cardTitle,{color:colors.text}]}>N5 video kurs</Text><Text style={[styles.cardSub,{color:colors.muted}]}>Boshlang‘ich daraja uchun</Text></View><View style={styles.soonBadge}><Text style={styles.soonText}>TEZ ORADA</Text></View></View>
        {[['videocam','25 dars va 75 video uchun xarita'],['map','5 ta mavzuli bosqich'],['language','Belgilar, so‘zlar va grammatika'],['headset','Tinglash va o‘qish yo‘nalishi']].map(([icon,text])=><View key={text} style={styles.feature}><View style={styles.featureIcon}><Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={18} color="#859A48"/></View><Text style={[styles.featureText,{color:colors.secondary}]}>{text}</Text><Ionicons name="checkmark" color="#8BA941" size={17}/></View>)}
        <View style={[styles.priceSection,{borderTopColor:colors.border}]}><Text style={[styles.priceLabel,{color:colors.muted}]}>KURS NARXI</Text><Text style={[styles.price,{color:colors.text}]}>Tez orada e’lon qilinadi</Text><Text style={[styles.priceHint,{color:colors.muted}]}>Alohida video kurs tarifi</Text></View>
        <View accessibilityRole="text" style={styles.disabledButton}><Ionicons name="time-outline" size={21} color="#7D8E5D"/><Text style={styles.disabledText}>Sotuv hali boshlanmagan</Text></View>
      </View>
      <Text style={[styles.note,{color:colors.muted}]}>Kursga kirish va to‘lov shartlari sotuv boshlanganda shu yerda ko‘rsatiladi. Kurs muddati davomida KitsuGO Premium ham beriladi.</Text>
      <Pressable accessibilityRole="button" onPress={()=>router.replace('/(tabs)/lessons')} style={styles.back}><Ionicons name="map-outline" color="#7C9346" size={20}/><Text style={styles.backText}>Darslar xaritasini ko‘rish</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
  content:{padding:18,paddingBottom:30,width:'100%',maxWidth:560,alignSelf:'center'},hero:{paddingVertical:20,borderRadius:27,alignItems:'center',marginBottom:20},tag:{color:'#A18B4B',fontSize:10,fontWeight:'900',letterSpacing:2},title:{fontSize:25,fontWeight:'900',marginTop:5},subtitle:{fontSize:12,marginTop:7},card:{padding:18,borderRadius:24,borderWidth:1},cardHeading:{flexDirection:'row',gap:10,alignItems:'center',marginBottom:20},cardTitle:{fontSize:18,fontWeight:'900'},cardSub:{fontSize:10,marginTop:4},soonBadge:{marginLeft:'auto',backgroundColor:'#F7EDCD',borderRadius:8,padding:6},soonText:{fontSize:7,fontWeight:'900',color:'#A18741'},feature:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:13},featureIcon:{width:31,height:31,borderRadius:10,backgroundColor:'#9BAF5D20',alignItems:'center',justifyContent:'center'},featureText:{flex:1,fontSize:12,fontWeight:'600'},priceSection:{marginTop:8,paddingTop:18,borderTopWidth:1,gap:7},priceLabel:{fontSize:9,fontWeight:'800',letterSpacing:1},price:{fontSize:19,fontWeight:'900'},priceHint:{fontSize:11},disabledButton:{marginTop:20,minHeight:53,borderRadius:16,backgroundColor:'#BAC99840',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},disabledText:{color:'#7D8E5D',fontSize:13,fontWeight:'800'},note:{fontSize:11,lineHeight:18,textAlign:'center',paddingHorizontal:12,marginTop:18},back:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:20},backText:{fontSize:13,fontWeight:'800',color:'#7C9346'},
});
