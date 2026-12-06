'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, FileSpreadsheet, X, CheckCircle, XCircle,
  AlertTriangle, ChevronDown, BookOpen, Download, Copy, Check,
  Bot,
} from 'lucide-react';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Book } from '@/lib/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UploadResult {
  message:  string;
  created:  number;
  skipped:  number;
  errors:   { row: number; message: string }[];
}

// ─── Drop Zone ────────────────────────────────────────────────────────────────

function DropZone({
  file, onFile, accept,
}: { file: File | null; onFile: (f: File) => void; accept: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) onFile(f);
  }, [onFile]);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onClick={() => inputRef.current?.click()}
      className={cn(
        'border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200',
        isDragging
          ? 'border-primary bg-primary/10 scale-[1.01]'
          : file
            ? 'border-success/60 bg-success/5'
            : 'border-border hover:border-primary/60 hover:bg-surface-2/40',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }}
      />

      {file ? (
        <div className="flex flex-col items-center gap-3">
          <FileSpreadsheet size={40} className="text-success" />
          <div>
            <p className="font-semibold text-text-primary">{file.name}</p>
            <p className="text-sm text-text-muted mt-0.5">
              {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
          <span className="text-xs text-success bg-success/10 px-3 py-1 rounded-full border border-success/30">
            {"✓ Yuklashga tayyor"}
          </span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Upload size={32} className="text-text-muted" />
          <div>
            <p className="font-semibold text-text-secondary">
              {"Faylni bu yerga tashlang yoki tanlash uchun "} <span className="text-primary">{"bosing"}</span>
            </p>
            <p className="text-xs text-text-muted mt-1">{"CSV, XLS, XLSX — maksimal 10 MB"}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Result Display ───────────────────────────────────────────────────────────

function UploadResultPanel({ result }: { result: UploadResult }) {
  const [showErrors, setShowErrors] = useState(false);
  const total = result.created + result.skipped + result.errors.length;

  const createdPct = total > 0 ? (result.created / total) * 100 : 0;
  const skippedPct = total > 0 ? (result.skipped / total) * 100 : 0;
  const errorPct   = total > 0 ? (result.errors.length / total) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-glass p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className={cn(
          'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
          result.errors.length > 0 && result.created === 0
            ? 'bg-danger/20' : result.errors.length > 0
            ? 'bg-accent/20' : 'bg-success/20',
        )}>
          {result.errors.length > 0 && result.created === 0
            ? <XCircle size={20} className="text-danger" />
            : result.errors.length > 0
            ? <AlertTriangle size={20} className="text-accent" />
            : <CheckCircle size={20} className="text-success" />
          }
        </div>
        <div>
          <p className="font-semibold text-text-primary">{"Yuklash yakunlandi — HTTP 207"}</p>
          <p className="text-sm text-text-muted">{result.message}</p>
        </div>
      </div>

      {/* Stat pills */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-success/10 border border-success/30 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-success">{result.created}</p>
          <p className="text-xs text-text-muted mt-1">{"Yaratildi"}</p>
        </div>
        <div className="bg-accent/10 border border-accent/30 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-accent">{result.skipped}</p>
          <p className="text-xs text-text-muted mt-1">{"O'tkazib yuborildi"}</p>
        </div>
        <div className="bg-danger/10 border border-danger/30 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-danger">{result.errors.length}</p>
          <p className="text-xs text-text-muted mt-1">{"Xatolar"}</p>
        </div>
      </div>

      {/* Stacked bar chart */}
      <div className="h-3 rounded-full overflow-hidden flex">
        <motion.div initial={{ width: 0 }} animate={{ width: `${createdPct}%` }} transition={{ duration: 0.6 }} className="bg-success h-full" />
        <motion.div initial={{ width: 0 }} animate={{ width: `${skippedPct}%` }} transition={{ duration: 0.6, delay: 0.1 }} className="bg-accent h-full" />
        <motion.div initial={{ width: 0 }} animate={{ width: `${errorPct}%` }} transition={{ duration: 0.6, delay: 0.2 }} className="bg-danger h-full" />
      </div>
      <div className="flex gap-4 text-xs text-text-muted">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-success inline-block" /> {"Yaratilgan "}{createdPct.toFixed(0)}%</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" /> {"O'tkazib yuborilgan "}{skippedPct.toFixed(0)}%</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-danger inline-block" /> {"Xatolar "}{errorPct.toFixed(0)}%</span>
      </div>

      {/* Error list */}
      {result.errors.length > 0 && (
        <div>
          <button
            onClick={() => setShowErrors((v) => !v)}
            className="flex items-center gap-2 text-sm text-danger hover:text-danger/80 transition-colors"
          >
            <ChevronDown size={14} className={cn('transition-transform', showErrors && 'rotate-180')} />
            {showErrors ? 'Yashirish' : 'Ko\'rsatish'} {result.errors.length} {"ta xato"}
          </button>

          <AnimatePresence>
            {showErrors && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 max-h-48 overflow-y-auto space-y-1.5 bg-danger/5 border border-danger/20 rounded-xl p-3">
                  {result.errors.map((e, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <XCircle size={12} className="text-danger shrink-0 mt-0.5" />
                      <span className="text-text-muted">{"Qator "}{e.row}: {e.message}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

// ─── Upload Page ──────────────────────────────────────────────────────────────

export default function AdminUploadPage() {
  const [file,      setFile]      = useState<File | null>(null);
  const [books,     setBooks]     = useState<Book[]>([]);
  const [bookId,    setBookId]    = useState('');
  const [topicName, setTopicName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [result,    setResult]    = useState<UploadResult | null>(null);

  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [useFileTopics, setUseFileTopics] = useState(false);

  const downloadTemplate = () => {
    const headers = 'japanese_word,hiragana,meaning,part_of_speech,jlpt_level,frequency,pitch_accent,te_form,ta_form,nai_form,masu_form,example_sentence,example_translation,synonyms,antonyms,nuance,kanji_info,additional_examples,compounds,topic_name\n';
    // The sample follows the dictionary's own conventions: readings in kana, every example with its reading in brackets.
    const sampleRow = '食べる,たべる,yemoq,fe\'l,N5,Top 500,②,食べて,食べた,食べない,食べます,私は朝ご飯を食べます。(わたしはあさごはんをたべます。),Men nonushta yeyman.,"召し上がる, 食う",,"「召し上がる」 — hurmat shakli, 「食う」 — qo‘pol, erkaklar nutqi.","[{""kanji"":""食"",""meaning"":""ovqat, yemoq"",""kunReading"":""た"",""onReading"":""ショク"",""strokes"":9}]","[{""sentence"":""りんごを食べたい。(りんごをたべたい。)"",""translation"":""Olma yegim keladi.""}]","[{""word"":""食事"",""hiragana"":""しょくじ"",""meaning"":""ovqatlanish""}]",Taomlar\n';
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent(headers + sampleRow);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", "vocab_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyPrompt = () => {
    let promptText = '';
    if (useFileTopics) {
      promptText = `Yapon tili so'zlarini o'rganish ilovasi uchun quyidagi talablar asosida 100 ta eng faol va kerakli so'zlarni tanlab, ularni Excel (XLSX) jadvaliga mos formatda shakllantirib ber.

Mavzularni o'zing tanla (har xil kundalik mavzular, masalan: Sayohat, Oila, Ob-havo, Biznes, Texnologiya va h.k.) va har bir so'z qaysi mavzuga tegishli ekanligini "topic_name" ustunida yozib ket.

Ustunlar ro'yxati va ularga qo'yiladigan talablar:
1. japanese_word - So'zning o'zi (Kanjida, agar kanji bo'lmasa faqat Kanada, masalan: "食べる", "solishtirish").
2. hiragana - So'zning faqat Xiragana yoki Katakanadagi o'qilishi (masalan: "たべる", "プレゼント").
3. meaning - So'zning o'zbek tilidagi aniq tarjimasi (masalan: "yemoq").
4. part_of_speech - So'z turkumi: "ot", "fe'l", "i-sifat", "na-sifat", "ravish", "zarracha", "olmosh", "undov", "bog'lovchi", "qo'shimcha".
5. jlpt_level - JLPT darajasi: "N5", "N4", "N3", "N2", "N1".
6. frequency - Ishlatilish darajasi (masalan: "Top 500", "Top 1000", "Top 2000", "Top 5000", "Boshqa").
7. pitch_accent - Pitch accent belgilari (masalan: "⓪", "①", "②", "③" va h.k.).
8. te_form - Fe'l va sifatlar uchun "te" shakli (bo'sh qolishi mumkin).
9. ta_form - Fe'l va sifatlar uchun "ta" shakli (bo'sh qolishi mumkin).
10. nai_form - Fe'l va sifatlar uchun inkor "nai" shakli (bo'sh qolishi mumkin).
11. masu_form - Fe'llar uchun "masu" shakli (bo'sh qolishi mumkin).
12. example_sentence - Chapda Kanjili yaponcha gap va o'ngda qavs ichida uning faqat xiragana/katakanadagi o'qilishi (masalan: "私は朝ご飯を食べます。(わたしはあさごはんをたべます。)").
13. example_translation - Namunaviy gapning o'zbekcha tarjimasi (masalan: "Men nonushta yeyman.").
14. synonyms - Sinonimlar (vergul bilan ajratilgan yaponcha so'zlar ro'yxati).
15. antonyms - Antonimlar (yaponcha so'zlar ro'yxati).
16. nuance - Sinonimlar orasidagi ma'no farqi yoki o'ziga xos qo'llanilishi haqida o'zbekcha qisqa izoh.
17. kanji_info - JSON array formatida so'z iyerogliflarining batafsil tahlili (Kanjisiz so'zlar uchun: []). Format: [{"kanji":"食","meaning":"yemoq","kunReading":"た","onReading":"ショク","strokes":9}] — o'qilishlar faqat kanada (kun — hiragana, on — katakana, yo'q bo'lsa "-")
18. additional_examples - JSON array formatida yana 2 ta namunaviy gap va o'zbekcha tarjimasi. Qavs ichida gapning xiragana o'qilishini ham kiriting. Format: [{"sentence":"りんごを食べたい。(りんごをたべたい。)","translation":"Olma yeyishni xohlayman."}]
19. compounds - JSON array formatida birikma so'zlar. Format: [{"word":"食堂","hiragana":"しょくどう","meaning":"oshxona"}]
20. topic_name - Ushbu so'z tegishli bo'lgan mavzu nomi (masalan: "Mevalar", "Sayohat" va h.k.).

Jadval formati:
Agar senda Python (Code Interpreter) bo'lsa, ushbu ma'lumotlarni to'g'ridan-to'g'ri .xlsx formatida fayl qilib generatsiya qiladigan Python kodini yozib, menga Excel faylini yuklab olish havolasini ber.
Agar Python yo'q bo'lsa, jadvalni toza Markdown jadvali ko'rinishida ber, shunda men uni to'g'ridan-to'g'ri Excelga nusxalab (copy-paste) olaman.`;
    } else {
      promptText = `Yapon tili so'zlarini o'rganish ilovasi uchun quyidagi talablar asosida berilgan mavzu bo'yicha 100 ta eng faol va kerakli so'zlarni tanlab, ularni Excel (XLSX) jadvaliga mos formatda shakllantirib ber.

Ustunlar ro'yxati va ularga qo'yiladigan talablar:
1. japanese_word - So'zning o'zi (Kanjida, agar kanji bo'lmasa faqat Kanada, masalan: "食べる", "here").
2. hiragana - So'zning faqat Xiragana yoki Katakanadagi o'qilishi (masalan: "たべる", "プレゼント").
3. meaning - So'zning o'zbek tilidagi aniq tarjimasi (masalan: "yemoq").
4. part_of_speech - So'z turkumi: "ot", "fe'l", "i-sifat", "na-sifat", "ravish", "zarracha", "olmosh", "undov", "bog'lovchi", "qo'shimcha".
5. jlpt_level - JLPT darajasi: "N5", "N4", "N3", "N2", "N1".
6. frequency - Ishlatilish darajasi (masalan: "Top 500", "Top 1000", "Top 2000", "Top 5000", "Boshqa").
7. pitch_accent - Pitch accent belgilari (masalan: "⓪", "①", "②", "③" va h.k.).
8. te_form - Fe'l va sifatlar uchun "te" shakli (bo'sh qolishi mumkin).
9. ta_form - Fe'l va sifatlar uchun "ta" shakli (bo'sh qolishi mumkin).
10. nai_form - Fe'l va sifatlar uchun inkor "nai" shakli (bo'sh qolishi mumkin).
11. masu_form - Fe'llar uchun "masu" shakli (bo'sh qolishi mumkin).
12. example_sentence - Chapda Kanjili yaponcha gap va o'ngda qavs ichida uning faqat xiragana/katakanadagi o'qilishi (masalan: "私は朝ご飯を食べます。(わたしはあさごはんをたべます。)").
13. example_translation - Namunaviy gapning o'zbekcha tarjimasi (masalan: "Men nonushta yeyman.").
14. synonyms - Sinonimlar (vergul bilan ajratilgan yaponcha so'zlar ro'yxati).
15. antonyms - Antonimlar (yaponcha so'zlar ro'yxati).
16. nuance - Sinonimlar orasidagi ma'no farqi yoki o'ziga xos qo'llanilishi haqida o'zbekcha qisqa izoh.
17. kanji_info - JSON array formatida so'z iyerogliflarining batafsil tahlili (Kanjisiz so'zlar uchun: []). Format: [{"kanji":"食","meaning":"yemoq","kunReading":"た","onReading":"ショク","strokes":9}] — o'qilishlar faqat kanada (kun — hiragana, on — katakana, yo'q bo'lsa "-")
18. additional_examples - JSON array formatida yana 2 ta namunaviy gap va o'zbekcha tarjimasi. Qavs ichida gapning xiragana o'qilishini ham kiriting. Format: [{"sentence":"りんごを食べたい。(りんごをたべたい。)","translation":"Olma yeyishni xohlayman."}]
19. compounds - JSON array formatida birikma so'zlar. Format: [{"word":"食堂","hiragana":"しょくどう","meaning":"oshxona"}]

Jadval formati:
Agar senda Python (Code Interpreter) bo'lsa, ushbu ma'lumotlarni to'g'ridan-to'g'ri .xlsx formatida fayl qilib generatsiya qiladigan Python kodini yozib, menga Excel faylini yuklab olish havolasini ber.
Agar Python yo'q bo'lsa, jadvalni toza Markdown jadvali ko'rinishida ber, shunda men uni to'g'ridan-to'g'ri Excelga nusxalab (copy-paste) olaman.

Mavzu: [MAVZU NOMINI SHU YERGA YOZING, masalan: Mevalar]`;
    }

    navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  useEffect(() => {
    api.get<{ data: Book[] }>('/books', { params: { limit: 500 } })
      .then(({ data }) => setBooks(data.data))
      .catch(() => {});
  }, []);

  const reset = () => {
    setFile(null); setError(null); setResult(null);
    setBookId(''); setTopicName('');
  };

  const handleCreateBook = async () => {
    const title = window.prompt('Yangi kitob nomini kiriting:');
    if (!title?.trim()) return;
    try {
      const { data } = await api.post<Book>('/books', { title: title.trim() });
      setBooks((prev) => [...prev, data]);
      setBookId(data.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      alert("Kitob yaratib bo'lmadi. " + (msg || ''));
    }
  };

  const handleUpload = async () => {
    if (!file) { setError('Iltimos, avval faylni tanlang.'); return; }
    if (!useFileTopics && (!bookId || !topicName.trim())) {
      setError('Iltimos, kitobni tanlang va mavzu nomini kiriting.'); return;
    }

    setIsLoading(true); setError(null); setResult(null);

    const form = new FormData();
    form.append('file', file);
    if (!useFileTopics) {
      form.append('bookId', bookId);
      form.append('topicName', topicName.trim());
    }

    try {
      const endpoint = useFileTopics ? '/admin/upload/words' : '/admin/upload/book-words';
      const { data }  = await api.post<UploadResult>(endpoint, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        validateStatus: (s) => s < 500,
      });
      setResult(data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg ?? 'Yuklash muvaffaqiyatsiz tugadi. Iltimos, qaytadan urinib ko\'ring.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary mb-1">{"Ommaviy yuklash"}</h1>
          <p className="text-text-muted text-sm">{"Kitob so'zlarini import qilish uchun CSV yoki Excel fayllarini yuklang."}</p>
        </div>
        <button
          onClick={downloadTemplate}
          className="btn-ghost border border-border px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 self-start sm:self-auto hover:bg-surface-2 transition-all"
        >
          <Download size={13} /> {"CSV Shablonni yuklash"}
        </button>
      </div>

      {/* ── AI Prompt Card ───────────────────────────────────────── */}
      <div className="card-glass p-5 border border-primary/20 bg-primary/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot size={20} className="text-primary" />
            <div>
              <h3 className="text-sm font-bold text-text-primary">{"AI yordamida yuklash"}</h3>
              <p className="text-xs text-text-muted mt-0.5">{"Gemini yoki ChatGPT-ga quyidagi promptni berib, mos jadval oling."}</p>
            </div>
          </div>
          <button
            onClick={copyPrompt}
            className="btn-primary text-xs px-3 py-2 flex items-center gap-1.5"
          >
            {copiedPrompt ? (
              <><Check size={12} /> {"Nusxalandi"}</>
            ) : (
              <><Copy size={12} /> {"Promptni nusxalash"}</>
            )}
          </button>
        </div>
      </div>

      {/* ── Selection mode toggle ── */}
      <div className="flex items-center justify-between p-4 bg-surface-2/40 border border-border/60 rounded-2xl">
        <div>
          <p className="font-semibold text-sm text-text-primary">Mavzularni fayl ichidan aniqlash</p>
          <p className="text-xs text-text-muted mt-0.5">Fayl ichidagi "topic_name" yoki "topic" ("mavzu") ustunidan foydalaniladi</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setUseFileTopics(!useFileTopics);
            setError(null);
            setResult(null);
          }}
          className={cn(
            'w-11 h-6 rounded-full p-0.5 transition-colors relative outline-none border border-transparent',
            useFileTopics ? 'bg-primary' : 'bg-surface-3 border-border'
          )}
        >
          <motion.div
            layout
            className="w-5 h-5 rounded-full bg-white shadow-sm"
            animate={{ x: useFileTopics ? 20 : 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          />
        </button>
      </div>

      {!useFileTopics && (
        <div className="card-glass p-5 space-y-4 animate-slide-down">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-sm font-medium text-text-secondary">
                <BookOpen size={13} /> {"Maqsadli kitob"}
              </label>
              <button
                type="button"
                onClick={handleCreateBook}
                className="text-xs text-primary hover:underline"
              >
                {"+ Yangi kitob yaratish"}
              </button>
            </div>
            <div className="relative">
              <select
                value={bookId}
                onChange={(e) => setBookId(e.target.value)}
                className="input-field pr-8 appearance-none cursor-pointer text-sm"
              >
                <option value="">{"Kitobni tanlang…"}</option>
                {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
              <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-secondary">{"Mavzu nomi"}</label>
            <input
              type="text"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="Masalan: Hayvonlar, Taomlar, Salomlashish…"
              className="input-field text-sm"
            />
            <p className="text-xs text-text-muted">{"Agar ushbu mavzu mavjud bo'lmasa, u yangidan yaratiladi."}</p>
          </div>
        </div>
      )}

      {/* ── Drop Zone ────────────────────────────────────────────── */}
      <DropZone
        file={file}
        onFile={(f) => { setFile(f); setResult(null); setError(null); }}
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      />

      {/* ── Clear button ─────────────────────────────────────────── */}
      {file && (
        <button onClick={reset} className="flex items-center gap-1.5 text-xs text-text-muted hover:text-danger transition-colors">
          <X size={12} /> {"Faylni o'chirish"}
        </button>
      )}

      {/* ── Error ────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm">
          <XCircle size={14} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {/* ── Upload Button ────────────────────────────────────────── */}
      <button
        onClick={handleUpload}
        disabled={!file || isLoading}
        className="btn-primary w-full py-3 flex items-center justify-center gap-2 text-sm"
      >
        {isLoading
          ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {"Yuklanmoqda…"}</>
          : <><Upload size={15} /> {"Yuklash va Import"}</>
        }
      </button>

      {/* ── Result Panel ─────────────────────────────────────────── */}
      <AnimatePresence>
        {result && <UploadResultPanel result={result} />}
      </AnimatePresence>
    </div>
  );
}
