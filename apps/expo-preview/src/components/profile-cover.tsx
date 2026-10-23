import { useTheme } from '../lib/theme';
import { useId, useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useProfileImageFocus } from '../lib/profile-image-focus';

export function ProfileCover({ imageUrl }: { imageUrl?: string }) {
  const { styles } = useTheme(createStyles);
  const id = useId().replace(/:/g, '');
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const focused = useProfileImageFocus();
  return <View testID="profile-cover" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.cover}>
    {imageUrl && failedImage !== imageUrl && (!imageUrl.endsWith('.gif') || focused) ? <Image testID="profile-cover-image" source={{ uri: imageUrl }} contentFit="cover" cachePolicy="disk" recyclingKey={imageUrl} style={StyleSheet.absoluteFill} onError={() => setFailedImage(imageUrl)} /> : <Svg width="100%" height="100%" viewBox="0 0 600 240" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`${id}-base`} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor="#3B4220" /><Stop offset="0.55" stopColor="#4C5623" /><Stop offset="1" stopColor="#292320" /></LinearGradient>
        <RadialGradient id={`${id}-red`} cx={70} cy={160} r={270} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#81923C" stopOpacity={0.85} /><Stop offset="0.6" stopColor="#6C7B32" stopOpacity={0.35} /><Stop offset="1" stopColor="#6C7B32" stopOpacity={0} /></RadialGradient>
        <RadialGradient id={`${id}-ember`} cx={440} cy={15} r={270} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#A8BB5A" stopOpacity={0.7} /><Stop offset="0.5" stopColor="#98AD46" stopOpacity={0.3} /><Stop offset="1" stopColor="#98AD46" stopOpacity={0} /></RadialGradient>
        <RadialGradient id={`${id}-gold`} cx={330} cy={255} r={210} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#B6C674" stopOpacity={0.58} /><Stop offset="0.5" stopColor="#A1B64C" stopOpacity={0.22} /><Stop offset="1" stopColor="#A1B64C" stopOpacity={0} /></RadialGradient>
      </Defs>
      <Rect width={600} height={240} fill={`url(#${id}-base)`} />
      <Rect width={600} height={240} fill={`url(#${id}-red)`} />
      <Rect width={600} height={240} fill={`url(#${id}-ember)`} />
      <Rect width={600} height={240} fill={`url(#${id}-gold)`} />
      <Path d="M-40 190C90 20 180 210 305 64S525-15 650 42" fill="none" stroke="#D9E1B7" strokeWidth={1} strokeOpacity={0.12} />
      <Circle cx={565} cy={205} r={96} stroke="#C6D392" strokeWidth={1} strokeOpacity={0.13} fill="none" />
      <Circle cx={565} cy={205} r={120} stroke="#C6D392" strokeWidth={0.7} strokeOpacity={0.08} fill="none" />
    </Svg>}
  </View>;
}

const createStyles = () => StyleSheet.create({ cover: { height: 134, width: '100%', borderRadius: 20, overflow: 'hidden', backgroundColor: '#3E461F' } });
