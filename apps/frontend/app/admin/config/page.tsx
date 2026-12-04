'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Save, Eye, EyeOff, CheckCircle, AlertCircle, RefreshCw, Wrench, Gift } from 'lucide-react';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

// ─── Known config keys ───────────────────────────────────────────────────────

const KNOWN_KEYS: { key: string; label: string; desc: string; sensitive: boolean; placeholder: string }[] = [
  {
    key:         'site_name',
    label:       'Sayt nomi',
    desc:        'Menyu va sarlavhalarda ko‘rinadigan nom.',
    sensitive:   false,
    placeholder: 'KitsuGO',
  },
  {
    key:         'support_telegram',
    label:       'Yordam uchun Telegram',
    desc:        'Saytda va ilovada "Telegram orqali yozish" havolasi shu akkauntga olib boradi. Bo‘sh qolsa — @kzk_exe.',
    sensitive:   false,
    placeholder: '@kzk_exe',
  },
  {
    key:         'app_min_version_android',
    label:       'Android: eng kichik versiya',
    desc:        'Shundan eski ilovada faqat "Yangilang" ekrani chiqadi. Yangi versiya Google Play’da chiqqandan keyin qo‘ying. Bo‘sh — majburlanmaydi.',
    sensitive:   false,
    placeholder: '1.0.3',
  },
  {
    key:         'app_min_version_ios',
    label:       'iPhone: eng kichik versiya',
    desc:        'Shundan eski ilovada faqat "Yangilang" ekrani chiqadi. Yangi versiya App Store’da chiqqandan keyin qo‘ying. Bo‘sh — majburlanmaydi.',
    sensitive:   false,
    placeholder: '1.0.3',
  },
  {
    key:         'app_store_url_ios',
    label:       'App Store havolasi',
    desc:        '"Yangilang" tugmasi ochadigan sahifa (masalan, https://apps.apple.com/app/id123456789).',
    sensitive:   false,
    placeholder: 'https://apps.apple.com/app/id…',
  },
  {
    key:         'site_announcement',
    label:       'Sayt e’loni',
    desc:        'Barcha foydalanuvchilarga ko‘rinadigan ixtiyoriy e’lon.',
    sensitive:   false,
    placeholder: 'KitsuGO’ga xush kelibsiz!',
  },

  // ─── Premium: pricing ───────────────────────────────────────────────────
  // Amounts in so'm. An empty value or 0 hides that option on /premium.
  {
    key:         'premium_price_monthly',
    label:       'Premium — oylik narx',
    desc:        "So'mda. Bo'sh qoldirilsa tariflar sahifasida narx ko'rsatilmaydi.",
    sensitive:   false,
    placeholder: '30000',
  },
  {
    key:         'premium_price_yearly',
    label:       'Premium — yillik narx',
    desc:        "So'mda. Ixtiyoriy — kiritilmasa yillik variant ko'rsatilmaydi.",
    sensitive:   false,
    placeholder: '300000',
  },
  {
    key:         'premium_price_lifetime',
    label:       'Premium — umrbod narx',
    desc:        "So'mda. Ixtiyoriy — kiritilmasa umrbod variant ko'rsatilmaydi.",
    sensitive:   false,
    placeholder: '750000',
  },

  // ─── Premium: to'lov kartasi ────────────────────────────────────────────
  // The bot shows these to the buyer. Without a card number it refuses to
  // start a purchase rather than asking for money with nowhere to send it.
  {
    key:         'payment_card_number',
    label:       'To‘lov kartasi raqami',
    desc:        "Bot shu kartani ko'rsatadi. Masalan: 8600 1234 5678 9012",
    sensitive:   false,
    placeholder: '8600 1234 5678 9012',
  },
  {
    key:         'payment_card_holder',
    label:       'Karta egasi',
    desc:        'Karta egasining ismi — bot chekni solishtirish uchun ko‘rsatadi.',
    sensitive:   false,
    placeholder: 'ALISHER RAHIMOV',
  },

  // ─── Premium: limits ────────────────────────────────────────────────────
  // These override the defaults in entitlement.service without a deploy.
  // Leave a field empty (or type "cheksiz") to remove the cap entirely.
  {
    key:         'limit_free_dailyGames',
    label:       'Bepul — kunlik o‘yin',
    desc:        "Bepul tarifda kuniga nechta o'yin. Standart: cheksiz. Raqam yozsangiz limit qo'yiladi. SRS takrorlash baribir cheklanmaydi.",
    sensitive:   false,
    placeholder: 'cheksiz',
  },
  {
    key:         'limit_free_dailyAiMessages',
    label:       'Bepul — kunlik AI javob',
    desc:        "Bepul foydalanuvchi kuniga nechta AI javob oladi. Standart: 0 — AI yopiq. 1.0.3 uchun 12 qo'yilgan. Diqqat: maydonni bo'sh qoldirsangiz yoki \"cheksiz\" yozsangiz AI cheklovsiz bo'ladi.",
    sensitive:   false,
    placeholder: '0',
  },
  {
    key:         'limit_free_maxTopics',
    label:       'Bepul — mavzular soni',
    desc:        'Standart: 3.',
    sensitive:   false,
    placeholder: '3',
  },
  {
    key:         'limit_free_maxWordsPerTopic',
    label:       'Bepul — mavzudagi so‘zlar',
    desc:        'Standart: 50.',
    sensitive:   false,
    placeholder: '50',
  },
  {
    key:         'limit_free_maxSavedWords',
    label:       'Bepul — saqlangan so‘zlar',
    desc:        "Bepul tarifda jami nechta so'z saqlanadi. Standart: 500.",
    sensitive:   false,
    placeholder: '500',
  },
  {
    key:         'limit_free_dailyTts',
    label:       'Bepul — kunlik talaffuz',
    desc:        'Standart: 50. Tizimga kirmagan mehmonlar hisobga olinmaydi.',
    sensitive:   false,
    placeholder: '50',
  },
  {
    key:         'limit_premium_dailyAiMessages',
    label:       'Premium — kunlik AI xabar',
    desc:        'Standart: 100. "cheksiz" deb yozsangiz limit olib tashlanadi.',
    sensitive:   false,
    placeholder: '100',
  },
  {
    key:         'limit_premium_maxTopics',
    label:       'Premium — mavzular soni',
    desc:        'Standart: 30.',
    sensitive:   false,
    placeholder: '30',
  },
  {
    key:         'limit_premium_maxWordsPerTopic',
    label:       'Premium — mavzudagi so‘zlar',
    desc:        'Standart: 200.',
    sensitive:   false,
    placeholder: '200',
  },
];

// ─── Maintenance mode ─────────────────────────────────────────────────────────
// These two keys get their own panel instead of a pair of text boxes: closing
// the site to every visitor is the one setting here that should never be
// flipped by mistyping a value into a generic field.

const MAINTENANCE_KEY = 'maintenance_mode';
const MAINTENANCE_MESSAGE_KEY = 'maintenance_message';
const MAINTENANCE_KEYS = [MAINTENANCE_KEY, MAINTENANCE_MESSAGE_KEY];

// ─── Tekin davr (free launch) ────────────────────────────────────────────────
// The 1.0.3 app hides Premium, so while it is in use this switch must stay on.
// It gets a panel of its own for the same reason as maintenance mode.

const FREE_LAUNCH_KEY = 'free_launch';
const FREE_LAUNCH_ON = new Set(['1', 'on', 'true', 'yes', 'ha', 'enabled']);

function FreeLaunchPanel({
  config, onSave,
}: {
  config: Record<string, string>;
  onSave: (k: string, v: string) => Promise<void>;
}) {
  const isOn = FREE_LAUNCH_ON.has((config[FREE_LAUNCH_KEY] ?? '').trim().toLowerCase());
  const [toggling, setToggling] = useState(false);

  const handleToggle = async () => {
    if (isOn && !window.confirm('Tekin davrni o‘chirsangiz, 1.0.3 ilovadagi foydalanuvchilarga Blok jumboq, JLPT, rasmlar va ulashish yopiladi, ilova esa buning sababini ko‘rsata olmaydi. Davom etasizmi?')) return;
    setToggling(true);
    await onSave(FREE_LAUNCH_KEY, isOn ? 'off' : 'on');
    setToggling(false);
  };

  return (
    <div className={cn('card-glass p-5 space-y-4 border', isOn ? 'border-success/50 bg-success/5' : 'border-border')}>
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
            isOn ? 'bg-success/15 border-success/30 text-success' : 'bg-surface-2 border-border text-text-muted',
          )}
        >
          <Gift size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text-primary text-sm">Tekin davr</p>
          <p className="text-xs text-text-muted mt-1 leading-relaxed">
            Yoqilganda Blok jumboq, JLPT sinovlari, kartochkaga rasm qo‘yish, profil rasmi va muqovasi hamda
            mavzularni ulashish hammaga bepul ochiladi: ilovada ham, saytda ham. Bepul limitlar (mavzular,
            so‘zlar, saqlangan so‘zlar, talaffuz) va AI o‘z sozlamalari bilan qoladi. Limit xabarlarida
            “Premium bilan…” taklifi chiqmaydi. 1.0.3 ilova ishlatilayotgan paytda yoqiq turishi shart.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-2/50 border border-border/50">
        <span className="text-sm font-semibold">
          Holat:{' '}
          <span className={isOn ? 'text-success' : 'text-text-muted'}>
            {isOn ? 'YOQIQ — funksiyalar bepul' : 'O‘CHIQ — Premium funksiyalar yopiq'}
          </span>
        </span>
        <button
          onClick={handleToggle}
          disabled={toggling}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-bold border transition-all shrink-0 disabled:opacity-60',
            isOn ? 'bg-surface-2 border-border text-text-primary hover:border-danger/50' : 'bg-success border-success text-white hover:opacity-90',
          )}
        >
          {toggling
            ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            : isOn ? 'O‘chirish' : 'Yoqish'}
        </button>
      </div>
    </div>
  );
}

const DEFAULT_MAINTENANCE_MESSAGE =
  "Saytda texnik ko'rik ketyapti. Iltimos, birozdan so'ng qayta urinib ko'ring.";

function MaintenancePanel({
  config, onSave,
}: {
  config: Record<string, string>;
  onSave: (k: string, v: string) => Promise<void>;
}) {
  const isOn = (config[MAINTENANCE_KEY] ?? 'off').trim().toLowerCase() === 'on';
  const savedMessage = config[MAINTENANCE_MESSAGE_KEY] ?? '';

  const [message, setMessage] = useState(savedMessage);
  const [toggling, setToggling] = useState(false);
  const [savingMsg, setSavingMsg] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  // The parent refetches after every write, so the field follows the server.
  useEffect(() => { setMessage(savedMessage); }, [savedMessage]);

  const handleToggle = async () => {
    setToggling(true);
    await onSave(MAINTENANCE_KEY, isOn ? 'off' : 'on');
    setToggling(false);
  };

  const handleSaveMessage = async () => {
    setSavingMsg(true);
    await onSave(MAINTENANCE_MESSAGE_KEY, message);
    setSavingMsg(false);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <div
      className={cn(
        'card-glass p-5 space-y-4 border',
        isOn ? 'border-danger/50 bg-danger/5' : 'border-border',
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
            isOn
              ? 'bg-danger/15 border-danger/30 text-danger'
              : 'bg-surface-2 border-border text-text-muted',
          )}
        >
          <Wrench size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text-primary text-sm">Texnik ko‘rik rejimi</p>
          <p className="text-xs text-text-muted mt-1 leading-relaxed">
            Yoqilganda saytga faqat ADMIN kira oladi. Qolgan hammaga “Texnik ko‘rik
            ketyapti” yozuvi chiqadi va API so‘rovlari to‘xtatiladi. Kirish sahifasi
            ochiq qoladi — o‘zingiz kirib, rejimni qayta o‘chira olasiz.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-2/50 border border-border/50">
        <span className="text-sm font-semibold">
          Holat:{' '}
          <span className={isOn ? 'text-danger' : 'text-success'}>
            {isOn ? 'YOPIQ — texnik ko‘rik' : 'OCHIQ — sayt ishlayapti'}
          </span>
        </span>
        <button
          onClick={handleToggle}
          disabled={toggling}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-bold border transition-all shrink-0 disabled:opacity-60',
            isOn
              ? 'bg-success border-success text-white hover:opacity-90'
              : 'bg-danger border-danger text-white hover:opacity-90',
          )}
        >
          {toggling
            ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            : isOn ? 'Saytni ochish' : 'Saytni yopish'}
        </button>
      </div>

      <div className="space-y-2">
        <label className="text-xs text-text-muted font-semibold uppercase tracking-wider">
          Foydalanuvchilarga chiqadigan matn
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={DEFAULT_MAINTENANCE_MESSAGE}
            className="input-field text-sm flex-1"
          />
          <button
            onClick={handleSaveMessage}
            disabled={message === savedMessage || savingMsg}
            className={cn(
              'px-3 py-2 rounded-lg text-sm font-medium border transition-all shrink-0',
              message !== savedMessage
                ? 'bg-primary border-primary text-white hover:bg-primary-hover shadow-glow-sm'
                : 'border-border text-text-muted opacity-50 cursor-not-allowed',
            )}
          >
            {savingMsg
              ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : savedMsg
                ? <CheckCircle size={14} className="text-success" />
                : <Save size={14} />}
          </button>
        </div>
        <p className="text-[11px] text-text-muted">
          Bo‘sh qoldirilsa standart matn ishlatiladi.
        </p>
      </div>
    </div>
  );
}

// ─── Config Row ───────────────────────────────────────────────────────────────

function ConfigRow({
  configKey, value, onSave, onDelete,
}: {
  configKey: string; value: string;
  onSave: (k: string, v: string) => Promise<void>;
  onDelete: (k: string) => Promise<void>;
}) {
  const meta        = KNOWN_KEYS.find((k) => k.key === configKey);
  const [val,       setVal]       = useState(value);
  const [show,      setShow]      = useState(!meta?.sensitive);
  const [saving,    setSaving]    = useState(false);
  const [deleting,  setDeleting]  = useState(false);
  const [saved,     setSaved]     = useState(false);
  const isDirty = val !== value;

  const handleSave = async () => {
    setSaving(true);
    await onSave(configKey, val);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(configKey);
  };

  return (
    <div className="card-glass p-5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-text-primary text-sm">
            {meta?.label ?? configKey}
            {meta?.sensitive && (
              <span className="ml-2 text-xs bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-full">
                Sensitive
              </span>
            )}
          </p>
          <p className="text-xs text-text-muted font-mono mt-0.5">{configKey}</p>
          {meta?.desc && <p className="text-xs text-text-muted mt-1 leading-relaxed">{meta.desc}</p>}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type={meta?.sensitive && !show ? 'password' : 'text'}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={meta?.placeholder ?? ''}
            className={cn('input-field text-sm pr-10', meta?.sensitive && 'font-mono')}
          />
          {meta?.sensitive && (
            <button
              onClick={() => setShow((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
            >
              {show ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          )}
        </div>

        <button
          onClick={handleSave}
          disabled={!isDirty || saving}
          className={cn(
            'px-3 py-2 rounded-lg text-sm font-medium border transition-all shrink-0',
            isDirty
              ? 'bg-primary border-primary text-white hover:bg-primary-hover shadow-glow-sm'
              : 'border-border text-text-muted opacity-50 cursor-not-allowed',
          )}
        >
          {saving
            ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            : saved
              ? <CheckCircle size={14} className="text-success" />
              : <Save size={14} />
          }
        </button>

        <button
          onClick={handleDelete}
          disabled={deleting}
          className="px-3 py-2 rounded-lg text-sm border border-border text-text-muted hover:text-danger hover:border-danger/50 transition-all shrink-0"
        >
          {deleting
            ? <div className="w-4 h-4 border-2 border-text-muted/30 border-t-danger rounded-full animate-spin" />
            : <Trash2 size={14} />
          }
        </button>
      </div>
    </div>
  );
}

// ─── Config Page ──────────────────────────────────────────────────────────────

export default function AdminConfigPage() {
  const [config,    setConfig]    = useState<Record<string, string>>({});
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [toast,     setToast]     = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // New key form
  const [newKey,    setNewKey]    = useState('');
  const [newVal,    setNewVal]    = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchConfig = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { data } = await api.get<Record<string, string>>('/admin/config');
      setConfig(data);
    } catch { setError('Sozlamalar yuklanmadi.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const handleSave = async (key: string, value: string) => {
    try {
      const { data } = await api.put<Record<string, string>>('/admin/config', { [key]: value });
      setConfig(data);
      showToast(`"${key}" saqlandi.`);
    } catch {
      showToast(`"${key}" saqlanmadi.`, 'error');
    }
  };

  const handleDelete = async (key: string) => {
    try {
      await api.delete(`/admin/config/${key}`);
      setConfig((prev) => { const n = { ...prev }; delete n[key]; return n; });
      showToast(`"${key}" o‘chirildi.`);
    } catch {
      showToast(`"${key}" o‘chirilmadi.`, 'error');
    }
  };

  const handleAddNew = async () => {
    if (!newKey.trim() || !newVal.trim()) return;
    setAddingNew(true);
    try {
      const { data } = await api.put<Record<string, string>>('/admin/config', { [newKey.trim()]: newVal.trim() });
      setConfig(data);
      setNewKey(''); setNewVal(''); setShowNewForm(false);
      showToast(`"${newKey.trim()}" qo‘shildi.`);
    } catch {
      showToast('Sozlama qo‘shilmadi.', 'error');
    } finally { setAddingNew(false); }
  };

  // Merge: show known keys first (even if not yet set), then extra keys from DB.
  // The maintenance keys are excluded — they have their own panel above.
  const knownKeysInDb    = KNOWN_KEYS.filter((k) => k.key in config);
  const unknownKeysInDb  = Object.keys(config).filter(
    (k) => !KNOWN_KEYS.find((m) => m.key === k) && !MAINTENANCE_KEYS.includes(k) && k !== FREE_LAUNCH_KEY,
  );
  const knownKeysNotInDb = KNOWN_KEYS.filter((k) => !(k.key in config));

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary mb-1">Sayt sozlamalari</h1>
          <p className="text-text-muted text-sm">Bazada saqlanadigan sozlamalarni boshqarish.</p>
        </div>
        <button onClick={fetchConfig} disabled={loading} className="p-2 rounded-lg border border-border text-text-muted hover:text-primary hover:border-primary/50 transition-all">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className={cn(
              'flex items-center gap-2 p-3 rounded-xl border text-sm',
              toast.type === 'success'
                ? 'bg-success/10 border-success/30 text-success'
                : 'bg-danger/10 border-danger/30 text-danger',
            )}
          >
            {toast.type === 'success'
              ? <CheckCircle size={14} /> : <AlertCircle size={14} />
            }
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {error && <p className="text-danger text-sm">{error}</p>}

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-28 skeleton rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Maintenance mode — its own panel, always first */}
          <MaintenancePanel config={config} onSave={handleSave} />
          <FreeLaunchPanel config={config} onSave={handleSave} />

          {/* Known keys that ARE set */}
          {knownKeysInDb.map(({ key }) => (
            <ConfigRow key={key} configKey={key} value={config[key]!} onSave={handleSave} onDelete={handleDelete} />
          ))}

          {/* Unknown keys from DB */}
          {unknownKeysInDb.map((key) => (
            <ConfigRow key={key} configKey={key} value={config[key]!} onSave={handleSave} onDelete={handleDelete} />
          ))}

          {/* Known keys NOT yet set (ghost state) */}
          {knownKeysNotInDb.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-text-muted uppercase tracking-widest font-semibold">Not configured yet</p>
              {knownKeysNotInDb.map(({ key, label, desc, placeholder, sensitive }) => (
                <div key={key} className="card-glass p-5 opacity-60 border-dashed space-y-3">
                  <div>
                    <p className="font-semibold text-text-primary text-sm">{label}</p>
                    <p className="text-xs text-text-muted font-mono mt-0.5">{key}</p>
                    {desc && <p className="text-xs text-text-muted mt-1">{desc}</p>}
                  </div>
                  <button
                    onClick={() => { setNewKey(key); setShowNewForm(true); }}
                    className="text-xs text-primary hover:underline"
                  >
                    + Set this value
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add new key form */}
          <div>
            {!showNewForm ? (
              <button
                onClick={() => setShowNewForm(true)}
                className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors"
              >
                <Plus size={14} /> Yangi sozlama qo‘shish
              </button>
            ) : (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="card-glass p-5 space-y-3"
              >
                <p className="font-semibold text-text-primary text-sm">Yangi sozlama</p>
                <input
                  type="text"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder="kalit_nomi (snake_case)"
                  className="input-field text-sm font-mono"
                />
                <input
                  type="text"
                  value={newVal}
                  onChange={(e) => setNewVal(e.target.value)}
                  placeholder="Qiymati…"
                  className="input-field text-sm"
                />
                <div className="flex gap-2">
                  <button onClick={() => setShowNewForm(false)} className="btn-ghost flex-1 py-2 text-sm">Bekor qilish</button>
                  <button
                    onClick={handleAddNew}
                    disabled={!newKey.trim() || !newVal.trim() || addingNew}
                    className="btn-primary flex-1 py-2 text-sm flex items-center justify-center gap-2"
                  >
                    {addingNew
                      ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      : <><Save size={13} /> Saqlash</>
                    }
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
