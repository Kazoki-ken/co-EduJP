import { Image, View } from 'react-native';

export function BrandMark({ size = 26 }: { size?: number }) {
  return <View style={{ width: size, height: size }}>
    <Image
      source={require('../../assets/kitsugo-mark.png')}
      accessibilityLabel="KitsuGO logosi"
      style={{ width: size, height: size }}
    />
  </View>;
}
