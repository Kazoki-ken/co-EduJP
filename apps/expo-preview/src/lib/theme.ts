import { createContext, useContext } from 'react';

export type ThemeMode = 'light' | 'dark';
export const darkColors = {
  background: '#161514', surface: '#1F1D1C', surfaceSoft: '#2A2725', border: '#3A3532',
  primary: '#9AAE47', primaryDark: '#85983D', accent: '#C3D383', onPrimary: '#202817', text: '#FAF9F6',
  secondary: '#B3ABA2', muted: '#8F8983', success: '#66BB8A', danger: '#FF6B8D',
  goldButtonStart: '#9AAE47', goldButtonEnd: '#85983D', goldButtonText: '#202817', goldButtonSecondary: '#2E3516',
  avatarStart: '#5A6629', avatarEnd: '#343B18', avatarLetter: '#EFF3E0', avatarBorder: '#8FA242',
};
export type ThemeColors = typeof darkColors;
/** "Matcha bog‘i" day theme: a soft matcha paper behind white cards, fresh lime buttons with dark text. */
export const lightColors: ThemeColors = {
  background: '#F7FAEF', surface: '#FFFFFF', surfaceSoft: '#EDF2E2', border: '#DCE6C6',
  primary: '#8DB33A', primaryDark: '#79A02B', accent: '#4C7212', onPrimary: '#1D2A12', text: '#1D2A12',
  secondary: '#4F5B43', muted: '#6E7B5C', success: '#247348', danger: '#D92350',
  goldButtonStart: '#9CC24A', goldButtonEnd: '#8DB33A', goldButtonText: '#1D2A12', goldButtonSecondary: '#2E3516',
  avatarStart: '#DCEBBE', avatarEnd: '#F3F8E6', avatarLetter: '#4C7212', avatarBorder: '#FFFFFF',
};

export interface ThemeValue {
  mode: ThemeMode;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  storageError: string | null;
}
export const ThemeContext = createContext<ThemeValue>({ mode: 'light', colors: lightColors, setMode: () => {}, storageError: null });
const styleCache = new WeakMap<(colors: ThemeColors) => unknown, Partial<Record<ThemeMode, unknown>>>();

/** Cache both palettes without remounting screens or resetting their state. */
export function useTheme<T = undefined>(createStyles?: (colors: ThemeColors) => T): ThemeValue & { styles: T } {
  const theme = useContext(ThemeContext);
  let styles: T = undefined as T;
  if (createStyles) {
    let cached = styleCache.get(createStyles);
    if (!cached) { cached = {}; styleCache.set(createStyles, cached); }
    if (!cached[theme.mode]) cached[theme.mode] = createStyles(theme.colors);
    styles = cached[theme.mode] as T;
  }
  return { ...theme, styles };
}

// Day surfaces are white on matcha paper; day greys lean matcha green.
const dayTints: Record<string, string> = {
  '#3C2421': '#FCEAE6', '#3B2421': '#FCEAE6', '#39221F': '#FCEAE6', '#321B17': '#FCEAE6',
  '#391F1B': '#FCEAE6', '#3B211D': '#FCEAE6', '#2D211E': '#FCEAE6', '#3C2621': '#FCEAE6',
  '#69403A': '#EDC9C0', '#764039': '#EDC9C0', '#6A3630': '#EDC9C0', '#5A2B22': '#EDC9C0',
  '#5C2A23': '#EDC9C0', '#81382D': '#EDC9C0', '#552820': '#FCEAE6', '#884031': '#EDC9C0',
  '#3B301F': '#FFF1D5', '#302013': '#FFF1D5', '#261D0B': '#FFF1D5', '#342A18': '#FFF1D5',
  '#342C1E': '#FFF1D5', '#493A1C': '#FFF1D5', '#332416': '#FFF1D5', '#3A2818': '#FFF1D5',
  '#66502B': '#E4C888', '#756035': '#E4C888', '#6A512D': '#E4C888', '#70522E': '#E4C888',
  '#68512C': '#E4C888', '#68502C': '#E4C888', '#65512D': '#E4C888', '#655132': '#E4C888',
  '#84682C': '#E4C888', '#76512C': '#E4C888', '#705432': '#E4C888', '#6B5130': '#E4C888',
  '#302E2A': '#EDF2E2', '#322B24': '#EDF2E2', '#211E1D': '#FFFFFF', '#221D1A': '#FFFFFF', '#211E1B': '#EDF2E2',
  '#1B1918': '#FFFFFF', '#30241D': '#FFFFFF', '#282019': '#FFFFFF', '#292219': '#FFFFFF',
  '#24201B': '#FFFFFF', '#211B18': '#FFFFFF', '#2B251F': '#FFFFFF', '#211D19': '#FFFFFF',
  '#30271F': '#FFFFFF', '#332A24': '#FFFFFF', '#342820': '#FFFFFF', '#30251B': '#FFF0DB',
  '#30291C': '#FFF0DB', '#362B1E': '#FFF0DB', '#3B2D1E': '#FFF0DB', '#3A2D1F': '#FFF0DB',
  '#402718': '#FDE7D8', '#40331E': '#FFF0DB', '#4B321B': '#FFF0DB', '#4A3521': '#FFF0DB',
  '#4A403A': '#DCE6C6', '#4A3A2E': '#DCE6C6', '#3A3028': '#E8EFDA', '#493622': '#DFC7AA',
  '#46372B': '#DFC7AA', '#5C4028': '#DFC7AA', '#745334': '#DFC7AA', '#6A5136': '#DFC7AA',
  '#4E3E2D': '#DFC7AA', '#51402A': '#DFC7AA', '#5D4A31': '#DFC7AA', '#3D332C': '#E8EFDA',
  '#21372A': '#E6F3EA', '#B8DAC1': '#8DC4A1', '#7F1D1D': '#BC382D',
  '#FFD17A': '#875508', '#FFDB91': '#875508', '#FFCF7D': '#875508', '#F7C858': '#875508',
  '#FBE4B3': '#875508', '#EDBC65': '#875508', '#F0BC63': '#875508', '#EBB14E': '#A66C13',
  '#DEB879': '#A66C13', '#CBB99C': '#75644F', '#CDB18D': '#907352', '#C7B7A5': '#75644F',
  '#736C64': '#6E7B5C', '#605B55': '#6E7B5C', '#706453': '#6E7B5C', '#67594A': '#6E7B5C',
  '#524638': '#6E7B5C', '#66564B': '#6E7B5C', '#534D47': '#9AA68A', '#453C2C': '#9AA68A',
  '#42342B': '#EDF2E2', '#161514F2': '#FFFFFFF2', '#FFE1A6': '#875508',
  '#17192C': '#F2F0FA', '#252A45': '#FFFFFF', '#4C5476': '#D3D2E4', '#707AA4': '#72768C',
  '#9DA9D6': '#636C96', '#F9E8BC': '#875508', '#F9C47D': '#875508', '#FF696A': '#BC382D',
  '#F2A90044': '#E7B55155', '#E8392944': '#E8392922',
  'rgba(31,29,28,0.8)': 'rgba(255,255,255,0.94)', 'rgba(31,29,28,0.9)': 'rgba(255,255,255,0.96)',
  'rgba(31,29,28,0.88)': 'rgba(255,255,255,0.96)', 'rgba(42,39,37,0.9)': 'rgba(237,242,226,0.96)',
  'rgba(42,39,37,0.7)': 'rgba(237,242,226,0.9)', 'rgba(22,21,20,0.88)': 'rgba(255,255,255,0.96)',
  'rgba(21,19,17,0.7)': 'rgba(255,255,255,0.92)', 'rgba(58,53,50,0.5)': 'rgba(232,239,218,0.85)',
  'rgba(112,91,67,0.35)': 'rgba(199,157,96,0.3)', 'rgba(28,25,23,0.4)': 'rgba(42,32,24,0.24)',
};
const accentTints: Record<string, string> = {
  "#FAF9F6": "#F9FAF6",
  "#F1766B": "#C2D08C",
  "#BC382D": "#92A544",
  "#3C2421": "#373C21",
  "#FCEAE6": "#F5F7EB",
  "#3B2421": "#363B21",
  "#39221F": "#34391F",
  "#321B17": "#2D3217",
  "#391F1B": "#33391B",
  "#3B211D": "#353B1D",
  "#2D211E": "#2A2D1E",
  "#3C2621": "#373C21",
  "#69403A": "#60693A",
  "#EDC9C0": "#E1E8C5",
  "#764039": "#6A7639",
  "#6A3630": "#5E6A30",
  "#5A2B22": "#4E5824",
  "#5C2A23": "#505A25",
  "#81382D": "#6D7C32",
  "#552820": "#495322",
  "#884031": "#748336",
  "#3B301F": "#353B1F",
  "#FFF1D5": "#EFF3E1",
  "#302013": "#2A3013",
  "#261D0B": "#1F230E",
  "#342A18": "#2E3418",
  "#342C1E": "#30341E",
  "#493A1C": "#3F481D",
  "#332416": "#2D3316",
  "#3A2818": "#333A18",
  "#66502B": "#5A662B",
  "#E4C888": "#C8D597",
  "#756035": "#687535",
  "#6A512D": "#5E6A2D",
  "#70522E": "#63702E",
  "#68512C": "#5C682C",
  "#68502C": "#5C682C",
  "#65512D": "#5A652D",
  "#655132": "#5B6532",
  "#84682C": "#6E7D33",
  "#76512C": "#65732F",
  "#705432": "#647032",
  "#6B5130": "#5F6B30",
  "#30241D": "#2C301D",
  "#282019": "#252819",
  "#292219": "#262919",
  "#30271F": "#2D301F",
  "#342820": "#303420",
  "#30251B": "#2C301B",
  "#FFF0DB": "#F2F5E5",
  "#30291C": "#2C301C",
  "#362B1E": "#31361E",
  "#3B2D1E": "#353B1E",
  "#3A2D1F": "#353A1F",
  "#402718": "#373E1A",
  "#FDE7D8": "#F0F3E2",
  "#40331E": "#39401E",
  "#4B321B": "#40481E",
  "#4A3521": "#424A21",
  "#4A3A2E": "#444A2E",
  "#493622": "#414922",
  "#DFC7AA": "#D3DDAC",
  "#46372B": "#41462B",
  "#5C4028": "#525C28",
  "#745334": "#677434",
  "#6A5136": "#606A36",
  "#4E3E2D": "#474E2D",
  "#51402A": "#49512A",
  "#5D4A31": "#545D31",
  "#7F1D1D": "#626F2D",
  "#FFD17A": "#CDD8A1",
  "#875508": "#5A6629",
  "#FFDB91": "#D6DFB1",
  "#FFCF7D": "#CED9A3",
  "#F7C858": "#BECC83",
  "#FBE4B3": "#E1E8C6",
  "#EDBC65": "#BFCD85",
  "#F0BC63": "#BFCD86",
  "#EBB14E": "#B5C673",
  "#A66C13": "#748336",
  "#DEB879": "#C1CF88",
  "#CBB99C": "#C2CB9C",
  "#CDB18D": "#C0CD8D",
  "#907352": "#849052",
  "#C7B7A5": "#C0C7A5",
  "#453C2C": "#40452C",
  "#42342B": "#3D422B",
  "#FFE1A6": "#DEE5C0",
  "#F9E8BC": "#E4EACB",
  "#F9C47D": "#CCD89E",
  "#F2A90044": "#97AC4644",
  "#E7B55155": "#B5C67255",
  "#E8392944": "#A6BA5744",
  "#E8392922": "#A6BA5722",
  "rgba(112,91,67,0.35)": "rgba(103,112,67,0.35)",
  "rgba(199,157,96,0.3)": "rgba(175,193,102,0.3)",
  "rgba(42,32,24,0.24)": "rgba(38,42,24,0.24)"
};

export function themeColor(colors: ThemeColors, nightColor: string): string {
  const tint = colors === lightColors ? dayTints[nightColor] ?? nightColor : nightColor;
  return accentTints[tint] ?? tint;
}

export const radius = { small: 12, card: 20, large: 28 } as const;

/** Right/wrong colours shared by every game (answer tiles, result rows) and the kanji screens. */
export function feedbackColors(colors: ThemeColors) {
  return colors === lightColors
    ? { okBg: '#E6F3EA', okBorder: '#8DC4A1', ok: '#247348', errBg: '#FCEAE6', errBorder: '#EDC9C0', err: '#D92350', errText: '#BC382D' }
    : { okBg: '#21372A', okBorder: '#2F5A3E', ok: '#66BB8A', errBg: '#3B2421', errBorder: '#764039', err: '#FF6B8D', errText: '#FF8FA8' };
}
