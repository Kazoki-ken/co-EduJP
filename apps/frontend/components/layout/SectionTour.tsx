'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { SpotlightTour, type SpotlightStep } from './SpotlightTour';

export type SectionTourKey = 'dictionary' | 'library' | 'jlpt' | 'games';

interface SectionTourProps {
  tourKey: SectionTourKey;
  steps: SpotlightStep[];
  completionLabel?: string;
}

export function SectionTour({ tourKey, steps, completionLabel }: SectionTourProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    let active = true;

    api.get<{ completed: Record<string, string> }>('/auth/onboarding/section-tours')
      .then(({ data }) => {
        if (active && !data.completed[tourKey]) setOpen(true);
      })
      .catch(() => {
        // A guide must never prevent the section itself from being used.
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, isLoading, tourKey]);

  const complete = useCallback(async () => {
    await api.post(`/auth/onboarding/section-tours/${tourKey}/complete`);
    setOpen(false);
  }, [tourKey]);

  return (
    <SpotlightTour
      open={open}
      steps={steps}
      onFinish={complete}
      completionLabel={completionLabel}
      dialogLabel={`${tourKey} bo‘limi bilan tanishish`}
    />
  );
}
