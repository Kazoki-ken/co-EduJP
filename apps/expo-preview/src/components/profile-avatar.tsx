import { useState, type ReactNode } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { publicProfileImageUrl } from '../lib/profile-images';
import { useProfileImageFocus } from '../lib/profile-image-focus';
import { useTheme, type ThemeColors } from '../lib/theme';

export function ProfileAvatar({ username, avatarUrl, fallback, textStyle, testIDPrefix }: { username: string; avatarUrl?: string | null; fallback?: ReactNode; textStyle?: StyleProp<TextStyle>; testIDPrefix?: string }) {
  const { styles } = useTheme(createStyles);
  const [failed, setFailed] = useState<string | null>(null);
  const uri = publicProfileImageUrl(avatarUrl);
  const focused = useProfileImageFocus();
  return <View style={styles.root}>{uri && failed !== uri && (!uri.endsWith('.gif') || focused) ? <Image testID={testIDPrefix ? `${testIDPrefix}-avatar-image` : undefined} accessibilityLabel="Profil rasmi" source={{ uri }} contentFit="cover" cachePolicy="disk" recyclingKey={uri} style={StyleSheet.absoluteFill} onError={() => setFailed(uri)} /> : fallback ?? <Text style={[styles.letter, textStyle]}>{username[0]?.toUpperCase() ?? 'U'}</Text>}</View>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ root: { flex: 1, width: '100%', height: '100%', borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, letter: { color: colors.text, fontSize: 18, fontWeight: '900' } });
