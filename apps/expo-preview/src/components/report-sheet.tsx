import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import { confirmBlock } from '../lib/blocks';
import { useTheme, type ThemeColors } from '../lib/theme';
import { Notice, PrimaryButton } from './ui';

export type ReportTarget = 'TOPIC' | 'BOOK' | 'USER' | 'AI_TURN';
type Reason = 'SPAM' | 'OFFENSIVE' | 'INAPPROPRIATE_IMAGE' | 'WRONG_CONTENT' | 'OTHER';

const REASONS: { id: Reason; title: string; detail: string }[] = [
  { id: 'OFFENSIVE', title: 'Haqoratli yoki nomaqbul', detail: 'So‘kinish, kamsitish, zo‘ravonlik' },
  { id: 'INAPPROPRIATE_IMAGE', title: 'Nomaqbul rasm', detail: 'Profil rasmi, muqova yoki kartochka rasmi' },
  { id: 'SPAM', title: 'Spam yoki reklama', detail: 'Havolalar, reklama, takroriy kontent' },
  { id: 'WRONG_CONTENT', title: 'Xato yoki chalg‘ituvchi', detail: 'Noto‘g‘ri tarjima yoki ma’lumot' },
  { id: 'OTHER', title: 'Boshqa sabab', detail: 'Izohda yozing' },
];

const TARGET_LABEL: Record<ReportTarget, string> = { TOPIC: 'mavzu', BOOK: 'kitob', USER: 'profil', AI_TURN: 'Sensei javobi' };
/** An AI reply has no pictures or ads, so those reasons are not offered for it. */
const reasonsFor = (target: ReportTarget) => target === 'AI_TURN'
  ? REASONS.filter((item) => item.id === 'OFFENSIVE' || item.id === 'WRONG_CONTENT' || item.id === 'OTHER')
  : REASONS;

/**
 * "Shikoyat qilish": the learner picks a reason, may add a note, and the
 * report goes to the admins' queue. Opened from the ⋯ menu of public content.
 */
export function ReportSheet({ visible, targetType, targetId, onClose }: { visible: boolean; targetType: ReportTarget; targetId: string; onClose: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => { if (visible) { setReason(null); setDetails(''); setError(''); setSent(false); } }, [visible]);

  async function submit() {
    if (!reason || busy) return;
    if (reason === 'OTHER' && !details.trim()) { setError('Sababni qisqacha yozing.'); return; }
    setBusy(true); setError('');
    try {
      await api('/reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason, details: details.trim() || null }) });
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Shikoyat yuborilmadi. Qayta urinib ko‘ring.');
    } finally { setBusy(false); }
  }

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <Pressable accessibilityLabel="Yopish" style={styles.backdrop} onPress={busy ? undefined : onClose} />
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View style={styles.handle} />
        {sent ? <View style={styles.done}>
          <Ionicons name="checkmark-circle" size={44} color={colors.primary} />
          <Text style={styles.title}>Shikoyatingiz yuborildi</Text>
          <Text style={styles.detail}>Rahmat! Admin ko‘rib chiqadi va kerak bo‘lsa choralar ko‘radi.</Text>
          <PrimaryButton title="Yopish" onPress={onClose} />
        </View> : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Ionicons name="flag-outline" size={20} color={colors.danger} />
            <Text style={styles.title}>Shikoyat qilish</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Yopish" disabled={busy} onPress={onClose} style={styles.close}><Ionicons name="close" size={22} color={colors.muted} /></Pressable>
          </View>
          <Text style={styles.detail}>Bu {TARGET_LABEL[targetType]}da nima noto‘g‘ri?</Text>
          {reasonsFor(targetType).map((item) => {
            const active = reason === item.id;
            return <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={() => setReason(item.id)} style={[styles.reason, active && styles.reasonActive]}>
              <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={active ? colors.primary : colors.muted} />
              <View style={{ flex: 1 }}><Text style={styles.reasonTitle}>{item.title}</Text><Text style={styles.reasonDetail}>{item.detail}</Text></View>
            </Pressable>;
          })}
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder={reason === 'OTHER' ? 'Sababni yozing' : 'Izoh (ixtiyoriy)'}
            placeholderTextColor={colors.muted}
            maxLength={500}
            multiline
            style={styles.input}
          />
          {error ? <Notice message={error} /> : null}
          <PrimaryButton title="Yuborish" icon="send" busy={busy} disabled={!reason} onPress={() => void submit()} />
        </ScrollView>}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 560, alignSelf: 'center', maxHeight: '88%', backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: colors.border, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 6 },
  content: { paddingHorizontal: 18, paddingBottom: 6, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '800' },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  detail: { color: colors.secondary, fontSize: 13, lineHeight: 19 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  reasonActive: { borderColor: colors.primary },
  reasonTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  reasonDetail: { color: colors.muted, fontSize: 12, marginTop: 2 },
  input: { minHeight: 76, maxHeight: 140, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, color: colors.text, fontSize: 14, textAlignVertical: 'top', backgroundColor: colors.background },
  done: { alignItems: 'center', gap: 10, paddingHorizontal: 22, paddingVertical: 18 },
  // Same small top-right popover as the topic screen's ⋯ menu.
  popover: { position: 'absolute', width: 224, padding: 6, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, elevation: 8, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  popoverAction: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  popoverText: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' },
  popoverSeparator: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
});

/**
 * The ⋯ button for screen headers: report the content and, when the author is
 * known, block them (Apple 1.2). `onBlocked` runs once the block is saved.
 */
export function ReportMenuButton({ targetType, targetId, blockUsername, onBlocked }: { targetType: ReportTarget; targetId: string; blockUsername?: string; onBlocked?: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const { width: windowWidth } = useWindowDimensions();
  const button = useRef<View>(null);
  // Where the popover hangs: right under the ⋯ button, aligned to its right edge.
  const [anchor, setAnchor] = useState({ top: 64, right: 16 });
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<'report' | 'block' | null>(null);
  // iOS cannot show the next modal or alert while this one is still closing.
  function afterMenu() {
    const next = pending; setPending(null);
    if (next === 'report') setOpen(true);
    if (next === 'block' && blockUsername) void confirmBlock(blockUsername).then(done => { if (done) onBlocked?.(); });
  }
  function choose(next: 'report' | 'block') {
    setPending(next); setMenu(false);
    if (Platform.OS !== 'ios') setTimeout(() => { setPending(null); if (next === 'report') setOpen(true); else if (blockUsername) void confirmBlock(blockUsername).then(done => { if (done) onBlocked?.(); }); }, 0);
  }
  function openMenu() {
    if (!button.current) { setMenu(true); return; }
    button.current.measureInWindow((x, y, width, height) => {
      setAnchor({ top: y + height + 6, right: Math.max(12, windowWidth - (x + width)) });
      setMenu(true);
    });
  }
  return <>
    <View ref={button} collapsable={false}>
      <Pressable accessibilityRole="button" accessibilityLabel={blockUsername ? 'Shikoyat qilish yoki bloklash' : 'Shikoyat qilish'} accessibilityState={{ expanded: menu }} onPress={() => blockUsername ? openMenu() : setOpen(true)} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="ellipsis-horizontal" size={23} color={colors.secondary} />
      </Pressable>
    </View>
    {blockUsername ? <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)} onDismiss={afterMenu} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Menyuni yopish" style={StyleSheet.absoluteFill} onPress={() => setMenu(false)} />
        <View style={[styles.popover, anchor]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Shikoyat qilish" onPress={() => choose('report')} style={({ pressed }) => [styles.popoverAction, pressed && { opacity: 0.6 }]}><Ionicons name="flag-outline" size={17} color={colors.primary} /><Text style={styles.popoverText}>Shikoyat qilish</Text></Pressable>
          <View style={styles.popoverSeparator} />
          <Pressable accessibilityRole="button" accessibilityLabel={`@${blockUsername}ni bloklash`} onPress={() => choose('block')} style={({ pressed }) => [styles.popoverAction, pressed && { opacity: 0.6 }]}><Ionicons name="ban-outline" size={17} color={colors.danger} /><Text style={[styles.popoverText, { color: colors.danger }]} numberOfLines={1}>@{blockUsername}ni bloklash</Text></Pressable>
        </View>
      </View>
    </Modal> : null}
    <ReportSheet visible={open} targetType={targetType} targetId={targetId} onClose={() => setOpen(false)} />
  </>;
}
