import { Image } from 'expo-image';
export function SenseiMark({ size = 74 }: { size?: number }) {
  return <Image source={require('../../assets/mascot/fox-v1/fox-welcome-v1.png')} contentFit="contain" accessible={false} style={{ width: size, height: size }} />;
}
