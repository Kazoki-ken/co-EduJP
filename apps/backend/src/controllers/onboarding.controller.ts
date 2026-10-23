import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  completeFirstLesson,
  completeAppTour,
  completeSectionTour,
  getFirstLesson,
  getSectionTourProgress,
  saveOnboarding,
  SECTION_TOUR_KEYS,
} from '../services/onboarding.service';

const OnboardingSchema = z.object({
  goal: z.enum(['anime', 'jlpt', 'work', 'travel', 'fun']),
  level: z.enum(['zero', 'kana', 'n5', 'n3']),
  dailyMinutes: z.union([z.literal(5), z.literal(10), z.literal(20), z.literal(30)]),
  blocker: z.enum(['forget', 'boring', 'time', 'start']),
  learningStyles: z
    .array(z.enum(['games', 'test', 'write', 'ai', 'audio']))
    .min(1)
    .max(5)
    .transform((items) => [...new Set(items)]),
  referralSource: z.enum(['instagram', 'telegram', 'youtube', 'google', 'friend']),
});

const CompleteLessonSchema = z.object({
  wordIds: z.array(z.string().cuid()).min(1).max(5).transform((items) => [...new Set(items)]),
  score: z.number().int().min(0).max(3),
});

const SectionTourSchema = z.enum(SECTION_TOUR_KEYS);

export const putOnboarding = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const parsed = OnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  const profile = await saveOnboarding(req.user!.id, parsed.data);
  res.json({ profile });
};

export const getOnboardingFirstLesson = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  res.json(await getFirstLesson(req.user!.id));
};

export const postOnboardingFirstLesson = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const parsed = CompleteLessonSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  res.json(await completeFirstLesson(req.user!.id, parsed.data.wordIds, parsed.data.score));
};

export const postOnboardingTourComplete = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  res.json(await completeAppTour(req.user!.id));
};

export const getOnboardingSectionTours = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  res.json(await getSectionTourProgress(req.user!.id));
};

export const postOnboardingSectionTourComplete = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const tour = SectionTourSchema.safeParse(req.params.tour);
  if (!tour.success) {
    res.status(400).json({ error: 'Noma’lum tanishtirish bo‘limi' });
    return;
  }
  res.json(await completeSectionTour(req.user!.id, tour.data));
};
