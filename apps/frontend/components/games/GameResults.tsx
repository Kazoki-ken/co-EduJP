'use client';

import { motion } from 'framer-motion';
import { Home, RotateCcw, Zap, Target, Trophy, PartyPopper, CircleCheck, CircleX, Dumbbell } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GameResult } from '@/lib/types';
import { BadgeIcon } from '@/components/ui/BadgeIcon';

const SRS_LEVEL_LABELS: Record<number, string> = {
  1: 'Yangi', 2: 'Tanish', 3: 'Mashq qilingan', 4: "Ilg'or", 5: "O'zlashtirilgan",
};

interface GameResultsProps {
  result:       GameResult;
  onPlayAgain:  () => void;
  onGoHome:     () => void;
}

export function GameResults({ result, onPlayAgain, onGoHome }: GameResultsProps) {
  const isPerfect = result.accuracy === 100;
  const awardsXp = result.gameType === 'SHOOTER' || result.gameType === 'BLOCKS';
  const affectsSrs = !['FLASHCARD', 'MATCH', 'SHOOTER', 'BLOCKS'].includes(result.gameType);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="max-w-xl mx-auto animate-fade-in"
    >
      {/* Header */}
      <div className="text-center mb-6">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.2 }}
          className="text-6xl mb-3"
        >
          {isPerfect
            ? <PartyPopper size={60} className="mx-auto text-accent" />
            : result.accuracy >= 70
              ? <CircleCheck size={60} className="mx-auto text-success" />
              : <Dumbbell size={60} className="mx-auto text-primary" />}
        </motion.div>
        <h2 className="text-3xl font-extrabold text-text-primary">
          {isPerfect ? "Ajoyib!" : result.accuracy >= 70 ? "Barakalla!" : "Mashqni davom ettiring!"}
        </h2>
        <p className="text-text-muted mt-1">
          {result.totalCorrect}/{result.totalQuestions} to‘g‘ri
        </p>
      </div>

      {/* Stat cards */}
      <div className={cn('grid gap-3 mb-6', awardsXp ? 'grid-cols-2' : 'grid-cols-1 max-w-xs mx-auto')}>
        <StatCard
          icon={<Target size={18} className="text-primary" />}
          label="Aniqlik"
          value={`${result.accuracy}%`}
          delay={0.15}
        />
        {awardsXp && (
          <StatCard
            icon={<Zap size={18} className="text-accent" />}
            label="Olingan XP"
            value={`+${result.xpEarned}`}
            delay={0.25}
          />
        )}
      </div>

      {/* Badges earned */}
      {result.badgesEarned.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="card-glass p-5 mb-6"
        >
          <h3 className="text-sm font-semibold text-text-secondary mb-3 flex items-center gap-2">
            <Trophy size={14} className="text-accent" /> New Badges Unlocked!
          </h3>
          <div className="flex flex-wrap gap-3">
            {result.badgesEarned.map((badge, i) => (
              <motion.div
                key={badge.id}
                initial={{ scale: 0, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.6 + i * 0.1 }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl
                           bg-accent/10 border border-accent/30"
              >
                <BadgeIcon icon={badge.icon} size={22} className="text-accent" />
                <div>
                  <p className="text-xs font-bold text-accent">{badge.name}</p>
                  <p className="text-xs text-text-muted">{badge.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* SRS updates summary */}
      {result.srsUpdates.length > 0 && affectsSrs && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="card-glass p-5 mb-6 max-h-48 overflow-y-auto"
        >
          <h3 className="text-sm font-semibold text-text-secondary mb-3">SRS taraqqiyoti</h3>
          <div className="space-y-2">
            {result.srsUpdates.map((u) => (
              <div key={u.wordId} className="flex items-center justify-between text-xs">
                <span className={cn(
                  'flex items-center gap-1.5 font-medium',
                  u.correct ? 'text-success' : 'text-danger',
                )}>
                  {u.correct ? <CircleCheck size={16} /> : <CircleX size={16} />}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-text-muted">Lv {u.oldLevel}</span>
                  <span className="text-text-muted">→</span>
                  <span className={cn(
                    'font-semibold',
                    u.newLevel > u.oldLevel ? 'text-success' :
                    u.newLevel < u.oldLevel ? 'text-danger' : 'text-text-secondary',
                  )}>
                    Lv {u.newLevel} ({SRS_LEVEL_LABELS[u.newLevel]})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={onGoHome} className="btn-ghost flex items-center gap-2 flex-1 justify-center">
          <Home size={16} /> O&rsquo;yinlarga
        </button>
        <button onClick={onPlayAgain} className="btn-primary flex items-center gap-2 flex-1 justify-center">
          <RotateCcw size={16} /> Yana o&rsquo;ynash
        </button>
      </div>
    </motion.div>
  );
}

function StatCard({ icon, label, value, delay }: { icon: React.ReactNode; label: string; value: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 200, damping: 20 }}
      className="card-glass p-4 text-center"
    >
      <div className="flex justify-center mb-2">{icon}</div>
      <p className="text-xl font-extrabold text-text-primary">{value}</p>
      <p className="text-xs text-text-muted mt-0.5">{label}</p>
    </motion.div>
  );
}
