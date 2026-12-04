import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

// Each stage background was painted around five empty stone landings,
// alternating right / left / right / left / right. Stops sit on their centres.
const landingPoints = [
  { x: .678, y: .158 }, { x: .337, y: .343 }, { x: .689, y: .499 },
  { x: .353, y: .651 }, { x: .713, y: .811 },
] as const;

/** One background per stage, in map order. A stage holds at most five stops. */
export const studyMapScenes = [
  { source: require('../../assets/study-map/study-start-v3.webp'), points: landingPoints },
  { source: require('../../assets/study-map/study-bamboo-v3.webp'), points: landingPoints },
  { source: require('../../assets/study-map/study-creek-v3.webp'), points: landingPoints },
  { source: require('../../assets/study-map/study-meadow-v1.webp'), points: landingPoints },
  { source: require('../../assets/study-map/study-library-v3.webp'), points: landingPoints },
] as const;

export function StudyMapArt({ index, dark }: { index: number; dark: boolean }) {
  const cloudColor = dark ? '#607761' : '#E6F2EC';
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <Image source={studyMapScenes[index].source} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
    {dark ? <View style={[StyleSheet.absoluteFill, { backgroundColor: '#15261E', opacity: .35 }]} /> : null}
    {index > 0 ? <LinearGradient colors={[cloudColor, cloudColor+'00']} style={{position:'absolute',top:0,left:0,right:0,height:60}} /> : null}
    <LinearGradient colors={[cloudColor+'00', index === studyMapScenes.length-1 ? (dark ? '#191D17' : '#FBFCF6') : cloudColor]} style={{position:'absolute',bottom:0,left:0,right:0,height:60}} />
  </View>;
}

const CLOUD_HEIGHT = 176;

export function StudyMapClouds({ index, width, dark, children }: { index: number; width: number; dark: boolean; children: ReactNode }) {
  const height = index === 0 ? 120 : CLOUD_HEIGHT;
  // The banner and cloud share one frame, so wrapped stage titles stay centred.
  return <View testID={'map-cloud-'+index} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: index === 0 ? 0 : -height/2, width, height, justifyContent:'center', zIndex: 4 }}>
    <Image source={require('../../assets/study-map/study-clouds-v4.png')} style={{position:'absolute',left:-12,top:0,width:width+24,height}} contentFit="fill" tintColor={dark ? '#607761' : undefined} accessible={false} />
    {children}
  </View>;
}

export function StudyMapFinishClouds({ width, dark }: { width: number; dark: boolean }) {
  return <View testID="map-finish-clouds" pointerEvents="none" accessible={false} style={{position:'absolute',left:-12,top:-88,width:width+24,height:220,zIndex:0}}>
    <Image source={require('../../assets/study-map/study-clouds-v4.png')} style={StyleSheet.absoluteFill} contentFit="fill" tintColor={dark ? '#607761' : undefined} accessible={false} />
  </View>;
}

/** The learning-island vignette in the header card. */
export function StudyMapHeroArt({ width, height }: { width: number; height: number }) {
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}>
    <Image source={require('../../assets/study-map/academy-v1.png')} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={180} accessible={false} />
  </View>;
}
