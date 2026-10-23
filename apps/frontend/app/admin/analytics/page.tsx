'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Loader2, RefreshCw, Users } from 'lucide-react';
import api from '@/lib/api';

interface AnalyticsOption {
  id: string;
  label: string;
  count: number;
  percentage: number;
}

interface AnalyticsQuestion {
  key: string;
  label: string;
  multiple?: boolean;
  options: AnalyticsOption[];
}

interface AnalyticsResponse {
  summary: {
    totalUsers: number;
    completed: number;
    unanswered: number;
    completionRate: number;
    firstLessonCompleted: number;
    appTourCompleted: number;
  };
  questions: AnalyticsQuestion[];
}

export default function OnboardingAnalyticsPage() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<AnalyticsResponse>('/admin/onboarding-analytics');
      setData(response.data);
    } catch {
      setError("Onboarding analizini yuklab bo'lmadi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="py-20 flex justify-center gap-3 text-text-muted">
        <Loader2 className="animate-spin text-primary" size={22} /> Analiz yuklanmoqda…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card-glass p-8 text-center">
        <p className="text-danger mb-5">{error ?? "Ma'lumot topilmadi."}</p>
        <button onClick={load} className="btn-primary inline-flex items-center gap-2">
          <RefreshCw size={15} /> Qayta urinish
        </button>
      </div>
    );
  }

  const source = data.questions.find((question) => question.key === 'source');
  const remaining = data.questions.filter((question) => question.key !== 'source');

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary text-sm font-bold mb-2">
            <BarChart3 size={17} /> Analiz
          </div>
          <h1 className="text-2xl font-extrabold text-text-primary">Onboarding va SMM natijalari</h1>
          <p className="text-sm text-text-muted mt-1">Ro‘yxatdan o‘tgan foydalanuvchilarning javoblari.</p>
        </div>
        <button onClick={load} className="btn-ghost inline-flex items-center gap-2 text-sm">
          <RefreshCw size={14} /> Yangilash
        </button>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
        <SummaryCard icon={<Users size={19} />} label="Jami foydalanuvchi" value={data.summary.totalUsers} />
        <SummaryCard icon={<CheckCircle2 size={19} />} label="Onboarding tugatgan" value={data.summary.completed} />
        <SummaryCard icon={<BarChart3 size={19} />} label="To‘ldirish darajasi" value={`${data.summary.completionRate}%`} />
        <SummaryCard icon={<CheckCircle2 size={19} />} label="Birinchi darsni tugatgan" value={data.summary.firstLessonCompleted} />
        <SummaryCard icon={<CheckCircle2 size={19} />} label="Tanishtirishni tugatgan" value={data.summary.appTourCompleted} />
      </div>

      <div className="rounded-xl border border-border/60 bg-surface-2/40 px-4 py-3 text-sm text-text-muted">
        Javob bermagan yoki eski hisoblar: <strong className="text-text-primary">{data.summary.unanswered}</strong> ta.
        Foizlar onboardingni tugatgan {data.summary.completed} ta foydalanuvchiga nisbatan hisoblangan.
      </div>

      {source && (
        <section>
          <h2 className="text-lg font-extrabold text-text-primary mb-4">SMM manbalari</h2>
          <QuestionCard question={source} highlight />
        </section>
      )}

      <section>
        <h2 className="text-lg font-extrabold text-text-primary mb-4">O‘rganish ehtiyojlari</h2>
        <div className="grid xl:grid-cols-2 gap-5">
          {remaining.map((question) => <QuestionCard key={question.key} question={question} />)}
        </div>
      </section>
    </div>
  );
}

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="card-glass p-5">
      <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center mb-3">{icon}</div>
      <p className="text-2xl font-black text-text-primary">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      <p className="text-xs text-text-muted mt-1">{label}</p>
    </div>
  );
}

function QuestionCard({ question, highlight = false }: { question: AnalyticsQuestion; highlight?: boolean }) {
  return (
    <div className={`card-glass p-5 sm:p-6 ${highlight ? 'border-primary/30' : ''}`}>
      <div className="flex items-start justify-between gap-3 mb-5">
        <h3 className="font-bold text-text-primary">{question.label}</h3>
        {question.multiple && (
          <span className="text-[10px] rounded-full bg-accent/10 text-accent px-2 py-1 whitespace-nowrap">Ko‘p tanlov</span>
        )}
      </div>
      <div className="space-y-4">
        {question.options.map((option) => (
          <div key={option.id}>
            <div className="flex justify-between gap-4 text-sm mb-1.5">
              <span className="text-text-secondary font-medium">{option.label}</span>
              <span className="text-text-muted tabular-nums whitespace-nowrap">
                {option.count} ta · <strong className="text-text-primary">{option.percentage}%</strong>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-surface-2 overflow-hidden">
              <div
                className={`h-full rounded-full ${highlight ? 'bg-accent' : 'bg-primary'}`}
                style={{ width: `${Math.min(option.percentage, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      {question.multiple && (
        <p className="text-[11px] text-text-muted mt-5">Bir foydalanuvchi bir nechta variant tanlashi mumkin.</p>
      )}
    </div>
  );
}
