import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors, themeColor } from '../lib/theme';
import { publicProfileImageUrl } from '../lib/profile-images';
import { PremiumIcon } from './premium-icon';
import { ProfileAvatar } from './profile-avatar';
import { ProfileCover } from './profile-cover';

interface ProfileStatistic {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  value: number;
  label: string;
}

export function ProfileHeader({ username, avatarUrl, coverUrl, badge, subtitle, statistics, testIDPrefix = 'profile', onAvatarPress, onCoverPress, premiumLocked = false, editingDisabled = false }: {
  username: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  badge?: ReactNode;
  subtitle?: ReactNode;
  statistics: ProfileStatistic[];
  testIDPrefix?: string;
  onAvatarPress?: () => void;
  onCoverPress?: () => void;
  premiumLocked?: boolean;
  editingDisabled?: boolean;
}) {
  const { colors, styles } = useTheme(createStyles);
  const avatar = <>
    <View style={styles.avatarClip}><ProfileAvatar username={username} avatarUrl={avatarUrl} testIDPrefix={testIDPrefix} fallback={<LinearGradient colors={[colors.avatarStart, colors.avatarEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}><Text testID={`${testIDPrefix}-avatar-letter`} style={styles.avatarText}>{username[0]?.toUpperCase() ?? 'U'}</Text></LinearGradient>} /></View>
    {onAvatarPress ? <View pointerEvents="none" style={styles.avatarEdit}>{premiumLocked ? <PremiumIcon size={14} /> : <Ionicons name="camera" size={13} color={colors.text} />}</View> : null}
  </>;
  return <View testID={`${testIDPrefix}-hero`}>
    <View><ProfileCover imageUrl={publicProfileImageUrl(coverUrl)} />{onCoverPress ? <Pressable accessibilityRole="button" accessibilityLabel="Profil fonini o‘zgartirish" disabled={editingDisabled} onPress={onCoverPress} style={StyleSheet.absoluteFill}><View pointerEvents="none" style={styles.coverEdit}>{premiumLocked ? <PremiumIcon size={18} /> : <Ionicons name="camera-outline" size={20} color={colors.text} />}</View></Pressable> : null}</View>
    <View style={styles.body}>
      <View style={styles.identityTop}>
        {onAvatarPress ? <Pressable accessibilityRole="button" accessibilityLabel="Profil rasmini o‘zgartirish" disabled={editingDisabled} onPress={onAvatarPress} style={styles.avatarFrame} testID={`${testIDPrefix}-avatar`}>{avatar}</Pressable> : <View style={styles.avatarFrame} testID={`${testIDPrefix}-avatar`}>{avatar}</View>}
        {badge}
      </View>
      <Text testID={`${testIDPrefix}-name`} style={styles.name} numberOfLines={2}>{username}</Text>
      {subtitle ? <View style={styles.subtitle}>{subtitle}</View> : null}
      <View style={styles.stats}>
        {statistics.map(({ id, icon, color, value, label }) => <View key={id} testID={`${testIDPrefix}-stat-${id}`} accessible accessibilityLabel={`${value} ${label}`} style={styles.stat}>
          <View style={styles.statValue}><Ionicons name={icon} size={18} color={color} /><Text numberOfLines={1} adjustsFontSizeToFit style={styles.statNumber}>{value >= 1000 ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 }).format(value) : String(value)}</Text></View><Text style={styles.statLabel}>{label}</Text>
        </View>)}
      </View>
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  body: { paddingHorizontal: 8 }, identityTop: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  avatarFrame: { width: 88, height: 88, borderRadius: 44, borderWidth: 5, borderColor: colors.background, backgroundColor: colors.background, marginTop: -42 }, avatarClip: { flex: 1, borderRadius: 39, overflow: 'hidden' }, avatar: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', borderRadius: 39, borderWidth: 1, borderColor: colors.avatarBorder }, avatarText: { fontSize: 32, color: colors.avatarLetter, fontWeight: '900' },
  avatarEdit: { position: 'absolute', right: -3, bottom: -3, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' }, coverEdit: { position: 'absolute', right: 12, top: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: themeColor(colors, 'rgba(21,19,17,0.7)'), borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 23, lineHeight: 28, fontWeight: '900', letterSpacing: -0.5, marginTop: 12 }, subtitle: { marginTop: 4 },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: themeColor(colors, '#3D332C'), paddingVertical: 10, marginTop: 12 }, stat: { flex: 1, alignItems: 'center', gap: 7, paddingHorizontal: 4 }, statValue: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%' }, statNumber: { color: colors.text, fontWeight: '800', fontSize: 22, lineHeight: 27, letterSpacing: -0.5, flexShrink: 1 }, statLabel: { color: colors.muted, fontSize: 11 },
});
