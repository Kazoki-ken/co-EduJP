import { lightColors, type ThemeColors } from '../../lib/theme';

/**
 * The home dashboard's glass cards and lime accents. At night the lime glows
 * on dark glass; by day the cards are white with a soft matcha edge and a
 * deeper lime, so the accents keep their contrast on white.
 */
export function homePalette(colors: ThemeColors) {
  return colors === lightColors ? {
    card: '#FFFFFF', cardBorder: '#E2E7D2', heroStart: '#F6F9EA', heroEnd: '#FFFFFF', heroBorder: '#D6E0B4',
    lime: '#86A034', limeText: '#5C7021', limeSoft: '#EEF3DB', onLime: '#FFFFFF',
    track: '#E8ECDD', tile: '#F7F9F0', tileBorder: '#E1E7CF', divider: '#ECEFE4',
    shadow: '#6B7F2A', shadowOpacity: 0.1,
    // Spaced-repetition steps D1 → D5 and the week's days, pale → deep.
    steps: ['#DCE7B4', '#C5D68A', '#A9C25E', '#8FAE3C', '#76952A'],
    stepText: ['#4B5A1C', '#3F4D17', '#FFFFFF', '#FFFFFF', '#FFFFFF'],
  } : {
    card: 'rgba(30,31,26,0.88)', cardBorder: 'rgba(206,224,120,0.13)', heroStart: '#243019', heroEnd: '#1B1D17', heroBorder: 'rgba(206,224,120,0.2)',
    lime: '#C3DC55', limeText: '#CFE46E', limeSoft: 'rgba(195,220,85,0.12)', onLime: '#1D2410',
    track: 'rgba(255,255,255,0.07)', tile: 'rgba(255,255,255,0.04)', tileBorder: 'rgba(255,255,255,0.09)', divider: 'rgba(255,255,255,0.07)',
    shadow: '#000000', shadowOpacity: 0.35,
    steps: ['#5B6C29', '#768C33', '#93AA3D', '#B0C84A', '#CDE65A'],
    stepText: ['#1D2410', '#1D2410', '#1D2410', '#1D2410', '#1D2410'],
  };
}

export type HomePalette = ReturnType<typeof homePalette>;
