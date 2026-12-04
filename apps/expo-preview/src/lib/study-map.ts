import type { Href } from 'expo-router';

/**
 * The stage map behind the centre tab: five stages, each with up to five stops.
 * It knows nothing about where a stop's work comes from. AI tasks will fill
 * `stops` (title, progress, and the screen a stop opens); until then every stage
 * shows its numbered stops, locked after the first.
 */
export type MapStop = {
  id: string;
  title: string;
  /** 0–100. */
  percent: number;
  unlocked: boolean;
  /** The screen the stop opens. A stop without one cannot be tapped yet. */
  href?: Href;
};

export type MapStage = { id: string; title: string; subtitle: string; color: string; shade: string; stops: MapStop[] };

export const STOPS_PER_STAGE = 5;

const stages = [
  { title: 'Ilk qadam', color: '#8BA941', shade: '#5F7A29' },
  { title: 'Bambuk yo‘li', color: '#DB9360', shade: '#AE6536' },
  { title: 'Soy bo‘yida', color: '#689CC4', shade: '#3D7198' },
  { title: 'O‘tloq', color: '#D2A456', shade: '#9A7535' },
  { title: 'Kutubxona', color: '#B291CF', shade: '#8564A2' },
] as const;

/** The map before any task exists: numbered stops, only the very first open. */
export function emptyStudyMap(): MapStage[] {
  return stages.map((stage, index) => ({
    id: `stage-${index + 1}`,
    title: stage.title,
    subtitle: `${index * STOPS_PER_STAGE + 1}–${(index + 1) * STOPS_PER_STAGE}-topshiriqlar`,
    color: stage.color,
    shade: stage.shade,
    stops: Array.from({ length: STOPS_PER_STAGE }, (_, i) => {
      const number = index * STOPS_PER_STAGE + i + 1;
      return { id: `stop-${number}`, title: `${number}-topshiriq`, percent: 0, unlocked: number === 1 };
    }),
  }));
}

/** The stop to continue from: the first open one that is not finished. */
export function currentStop(stages: MapStage[]) {
  return stages.flatMap(stage => stage.stops).find(stop => stop.unlocked && stop.percent < 100);
}
