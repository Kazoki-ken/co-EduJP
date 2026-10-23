import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from './back-header';
import { Card, Field, GhostButton, Notice, PrimaryButton, Screen } from './ui';
import { useAuth } from '../lib/auth';
import { PERSONAL_STUDY_LIMIT, readPersonalStudy, removePersonalStudy, savePersonalStudy, type PersonalStudyEntry, type PersonalStudyKind } from '../lib/personal-study-storage';
import { useTheme, type ThemeColors } from '../lib/theme';

function localDay(offset = 0) {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}
function dayLabel(day: string) {
  if (!day) return 'Keyinroq';
  if (day === localDay()) return 'Bugun';
  if (day === localDay(1)) return 'Ertaga';
  return day.split('-').reverse().join('.');
}

export function PersonalStudyScreen({ kind }: { kind: PersonalStudyKind }) {
  const { user } = useAuth();
  const { colors, styles } = useTheme(createStyles);
  const plan = kind === 'plan';
  const [entries, setEntries] = useState<PersonalStudyEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [day, setDay] = useState(localDay);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<PersonalStudyEntry | null>(null);
  const lock = useRef(false);
  const activeAccount = useRef(user?.id);
  activeAccount.current = user?.id;
  const scroller = useRef<ScrollView>(null);

  useEffect(() => {
    let active = true;
    setReady(false); setError(''); setEntries([]);
    setTitle(''); setBody(''); setEditingId(null); setRemoved(null); setMessage('');
    if (!user?.id) return;
    void readPersonalStudy(user.id, kind).then(result => {
      if (active) { setEntries(result); setReady(true); }
    }).catch(() => { if (active) setError('Yozuvlar yuklanmadi. Qayta urinib ko‘ring.'); });
    return () => { active = false; };
  }, [user?.id, kind, reload]);

  function clearEditor() { setTitle(''); setBody(''); setDay(localDay()); setEditingId(null); }
  async function mutate(action: () => Promise<void>, success: () => void) {
    if (!user?.id || !ready || lock.current) return;
    const account = user.id;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try { await action(); if (activeAccount.current === account) success(); }
    catch (reason) { if (activeAccount.current === account) setError(reason instanceof Error && reason.message.includes('20 ta') ? reason.message : 'Saqlanmadi. Yozuvingiz shu yerda turibdi — qayta urinib ko‘ring.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function save() {
    if (!user?.id || !title.trim() || (!plan && !body.trim())) return;
    const previous = entries.find(entry => entry.id === editingId);
    const entry: PersonalStudyEntry = {
      id: previous?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      title: title.trim(), body: plan ? '' : body.trim(), day: plan ? day : '', completed: previous?.completed ?? false,
    };
    void mutate(() => savePersonalStudy(user.id, kind, entry), () => {
      setEntries(current => previous ? current.map(item => item.id === entry.id ? entry : item) : [entry, ...current]);
      clearEditor(); setMessage(plan ? 'Vazifa saqlandi.' : 'Qayd saqlandi.'); Keyboard.dismiss();
    });
  }
  function edit(entry: PersonalStudyEntry) {
    setEditingId(entry.id); setTitle(entry.title); setBody(entry.body); setDay(entry.day);
    setMessage(''); setError(''); scroller.current?.scrollTo({ y: 0, animated: true });
  }
  function toggle(entry: PersonalStudyEntry) {
    if (!user?.id) return;
    const next = { ...entry, completed: !entry.completed };
    void mutate(() => savePersonalStudy(user.id, kind, next), () => setEntries(current => current.map(item => item.id === entry.id ? next : item)));
  }
  function erase(entry: PersonalStudyEntry) {
    if (!user?.id) return;
    void mutate(() => removePersonalStudy(user.id, kind, entry.id), () => {
      setEntries(current => current.filter(item => item.id !== entry.id)); setRemoved(entry);
      if (editingId === entry.id) clearEditor();
    });
  }
  function undo() {
    if (!user?.id || !removed) return;
    const entry = removed;
    void mutate(() => savePersonalStudy(user.id, kind, entry), () => { setEntries(current => [entry, ...current]); setRemoved(null); });
  }
  const completed = entries.filter(entry => entry.completed).length;
  const full = entries.length >= PERSONAL_STUDY_LIMIT && !editingId;

  return <Screen scroll={false} decorative>
    <BackHeader title={plan ? 'O‘quv reja' : 'Qaydlar'} />
    <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.heading}>
        <View style={styles.headingCopy}><Text style={styles.title}>{plan ? 'Qadamlarni rejalang' : 'Darsdan qaydlar'}</Text><Text style={styles.subtitle}>{plan ? 'Kichik vazifalar bilan har kuni oldinga.' : 'So‘zlar, qoidalar va darsdan xulosalar.'}</Text></View>
        <Image accessible={false} source={plan ? require('../../assets/home/study-plan-v1.png') : require('../../assets/home/study-notes-v1.png')} contentFit="contain" style={styles.hero} />
      </View>
      <Text style={styles.localHint}>Shu qurilmada, hisobingiz uchun saqlanadi.</Text>
      {error ? <Notice message={error} /> : null}
      {!ready ? error ? <GhostButton title="Qayta urinish" onPress={() => setReload(value => value + 1)} /> : <ActivityIndicator color={colors.primary} /> : <>
        <Card style={styles.editor}>
          <Text style={styles.sectionTitle}>{editingId ? 'Tahrirlash' : plan ? 'Yangi vazifa' : 'Yangi qayd'}</Text>
          <Field label={plan ? 'Nima qilmoqchisiz?' : 'Sarlavha'} accessibilityLabel={plan ? 'Vazifa nomi' : 'Qayd sarlavhasi'} placeholder={plan ? 'Masalan, 10 ta yangi so‘z o‘rganish' : 'Masalan, N5 — birinchi dars'} value={title} onChangeText={setTitle} maxLength={plan ? 80 : 60} editable={!busy} />
          {plan ? <View style={styles.dayRow}>{[{ label: 'Bugun', value: localDay() }, { label: 'Ertaga', value: localDay(1) }, { label: 'Keyinroq', value: '' }].map(option => <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected: day === option.value }} disabled={busy} onPress={() => setDay(option.value)} style={[styles.dayChip, day === option.value && styles.daySelected]}><Text style={[styles.dayText, day === option.value && { color: colors.onPrimary }]}>{option.label}</Text></Pressable>)}</View> : <>
            <Field label="Yozuv" accessibilityLabel="Qayd matni" placeholder="Qoida, misol yoki eslab qolmoqchi bo‘lgan fikringiz…" value={body} onChangeText={setBody} maxLength={450} multiline textAlignVertical="top" editable={!busy} style={styles.bodyInput} />
            <Text style={styles.counter}>{body.length} / 450</Text>
          </>}
          {full ? <Text style={styles.subtitle}>20 ta yozuv saqlangan. Yangi yozuv uchun bittasini olib tashlang.</Text> : null}
          <PrimaryButton title={editingId ? 'O‘zgarishni saqlash' : plan ? 'Vazifa qo‘shish' : 'Qaydni saqlash'} icon={editingId ? 'checkmark' : 'add'} busy={busy} disabled={full || !title.trim() || (!plan && !body.trim())} onPress={save} />
          {editingId ? <GhostButton title="Bekor qilish" onPress={clearEditor} /> : null}
        </Card>
        {message ? <Text accessibilityLiveRegion="polite" style={styles.success}>{message}</Text> : null}
        {removed ? <View style={styles.undoRow}><Text style={styles.subtitle}>Yozuv olib tashlandi.</Text><Pressable accessibilityRole="button" disabled={busy} onPress={undo} style={styles.undoButton}><Text style={styles.undoText}>Qaytarish</Text></Pressable></View> : null}
        <View style={styles.listHeading}><Text style={styles.sectionTitle}>{plan ? 'Vazifalarim' : 'Qaydlarim'}</Text><Text style={styles.subtitle}>{plan ? `${completed} / ${entries.length} bajarildi` : `${entries.length} ta qayd`}</Text></View>
        {plan && entries.length > 0 ? <View style={styles.track}><View style={[styles.fill, { width: `${completed / entries.length * 100}%` }]} /></View> : null}
        {entries.length === 0 ? <Card style={styles.empty}><Ionicons name={plan ? 'calendar-outline' : 'create-outline'} size={30} color={colors.primary} /><Text style={styles.emptyTitle}>{plan ? 'Birinchi vazifangizdan boshlang' : 'Hozircha qayd yo‘q'}</Text><Text style={styles.subtitle}>{plan ? 'Vazifani yozing va bajarilganda belgilang.' : 'Darsdan muhim fikrni yuqorida yozib saqlang.'}</Text></Card> : entries.map(entry => <Card key={entry.id} style={styles.entry}>
          <View style={styles.entryHeading}>
            {plan ? <Pressable testID={`task-check-${entry.id}`} accessibilityRole="checkbox" aria-checked={entry.completed} accessibilityLabel={`${entry.title}: bajarildi`} accessibilityState={{ checked: entry.completed }} disabled={busy} onPress={() => toggle(entry)} style={styles.checkbox}><Ionicons name={entry.completed ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={entry.completed ? colors.primary : colors.muted} /></Pressable> : null}
            <View style={styles.entryCopy}><Text style={[styles.entryTitle, plan && entry.completed && styles.done]}>{entry.title}</Text>{plan ? <Text style={styles.subtitle}>{dayLabel(entry.day)}</Text> : null}</View>
          </View>
          {!plan ? <Text style={styles.noteBody}>{entry.body}</Text> : null}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${entry.title}: tahrirlash`} disabled={busy} onPress={() => edit(entry)} style={styles.action}><Ionicons name="create-outline" size={17} color={colors.accent} /><Text style={styles.actionText}>Tahrirlash</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${entry.title}: olib tashlash`} disabled={busy} onPress={() => erase(entry)} style={styles.action}><Ionicons name="trash-outline" size={16} color={colors.muted} /><Text style={styles.subtitle}>Olib tashlash</Text></Pressable>
          </View>
        </Card>)}
      </>}
    </ScrollView>
  </Screen>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 48, gap: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headingCopy: { flex: 1, gap: 8 },
  title: { color: colors.text, fontSize: 23, lineHeight: 28, fontWeight: '900' },
  subtitle: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  hero: { width: 78, height: 86 },
  localHint: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  editor: { gap: 14 },
  bodyInput: { minHeight: 130, paddingVertical: 12, fontSize: 15, lineHeight: 22 },
  counter: { color: colors.muted, fontSize: 11, textAlign: 'right' },
  dayRow: { flexDirection: 'row', gap: 7 },
  dayChip: { flex: 1, minHeight: 38, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  success: { color: colors.success, fontSize: 12 },
  undoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  undoButton: { padding: 12 },
  undoText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.primary },
  empty: { gap: 10, alignItems: 'center', paddingVertical: 24 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  entry: { gap: 12 },
  entryHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: { minWidth: 40, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  entryCopy: { flex: 1, gap: 3 },
  entryTitle: { color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: '800' },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
  noteBody: { color: colors.secondary, fontSize: 14, lineHeight: 22 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 5 },
  action: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
});
