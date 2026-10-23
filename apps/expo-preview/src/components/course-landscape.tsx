import { Image } from 'expo-image';
import { View } from 'react-native';

type CourseScene = 'sakura' | 'town' | 'mountain' | 'finish';

/** One consistent academy illustration, shared by the course's existing cards. */
export function CourseLandscape({ width = 180, height = 160 }: { kind?: CourseScene; width?: number; height?: number }) {
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}><Image source={require('../../assets/course/academy-v1.png')} style={{width:'100%',height:'100%'}} contentFit="contain" transition={180} accessible={false}/></View>;
}
