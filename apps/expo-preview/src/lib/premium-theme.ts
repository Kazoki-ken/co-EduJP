import { useTheme, type ThemeColors } from './theme';

const dark: ThemeColors = {
 background: '#161514', surface: '#1F1D1C', surfaceSoft: '#2A2725', border: '#3A3532',
 primary: '#E83929', primaryDark: '#B82216', accent: '#F2A900', onPrimary: '#FFFFFF', text: '#FAF9F6',
 secondary: '#B3ABA2', muted: '#736C64', success: '#66BB8A', danger: '#F1766B',
 goldButtonStart: '#FFD17A', goldButtonEnd: '#EDBC65', goldButtonText: '#332416', goldButtonSecondary: '#6A5136',
 avatarStart: '#69403A', avatarEnd: '#3C2421', avatarLetter: '#FFD17A', avatarBorder: '#884031',
};
const light: ThemeColors = {
 ...dark, background: '#FAF7F2', surface: '#FFFFFF', surfaceSoft: '#F3EEE6', border: '#E0D7CA',
 primary: '#D12B1C', primaryDark: '#B82216', accent: '#B07600', text: '#1C1917',
 secondary: '#57534E', muted: '#8A8177', success: '#247348', danger: '#BC382D',
};

const premiumDayTints: Record<string, string> = {
  '#3C2421': '#FCEAE6', '#3B2421': '#FCEAE6', '#39221F': '#FCEAE6', '#321B17': '#FCEAE6',
  '#391F1B': '#FCEAE6', '#3B211D': '#FCEAE6', '#2D211E': '#FCEAE6', '#3C2621': '#FCEAE6',
  '#69403A': '#EDC9C0', '#764039': '#EDC9C0', '#6A3630': '#EDC9C0', '#5A2B22': '#EDC9C0',
  '#5C2A23': '#EDC9C0', '#81382D': '#EDC9C0', '#552820': '#FCEAE6', '#884031': '#EDC9C0',
  '#3B301F': '#FFF1D5', '#302013': '#FFF1D5', '#261D0B': '#FFF1D5', '#342A18': '#FFF1D5',
  '#342C1E': '#FFF1D5', '#493A1C': '#FFF1D5', '#332416': '#FFF1D5', '#3A2818': '#FFF1D5',
  '#66502B': '#E4C888', '#756035': '#E4C888', '#6A512D': '#E4C888', '#70522E': '#E4C888',
  '#68512C': '#E4C888', '#68502C': '#E4C888', '#65512D': '#E4C888', '#655132': '#E4C888',
  '#84682C': '#E4C888', '#76512C': '#E4C888', '#705432': '#E4C888', '#6B5130': '#E4C888',
  '#302E2A': '#DEDAD2', '#322B24': '#DEDAD2', '#211E1D': '#FFFFFF', '#221D1A': '#FFFFFF', '#211E1B': '#DEDAD2',
  '#1B1918': '#FFFFFF', '#30241D': '#FFFFFF', '#282019': '#FFFFFF', '#292219': '#FFFFFF',
  '#24201B': '#FFFFFF', '#211B18': '#FFFFFF', '#2B251F': '#FFFFFF', '#211D19': '#FFFFFF',
  '#30271F': '#FFFFFF', '#332A24': '#FFFFFF', '#342820': '#FFFFFF', '#30251B': '#FFF0DB',
  '#30291C': '#FFF0DB', '#362B1E': '#FFF0DB', '#3B2D1E': '#FFF0DB', '#3A2D1F': '#FFF0DB',
  '#402718': '#FDE7D8', '#40331E': '#FFF0DB', '#4B321B': '#FFF0DB', '#4A3521': '#FFF0DB',
  '#4A403A': '#D1D5DB', '#4A3A2E': '#D1D5DB', '#3A3028': '#E5E7EB', '#493622': '#DFC7AA',
  '#46372B': '#DFC7AA', '#5C4028': '#DFC7AA', '#745334': '#DFC7AA', '#6A5136': '#DFC7AA',
  '#4E3E2D': '#DFC7AA', '#51402A': '#DFC7AA', '#5D4A31': '#DFC7AA', '#3D332C': '#E5E7EB',
  '#21372A': '#E6F3EA', '#B8DAC1': '#8DC4A1', '#7F1D1D': '#BC382D',
  '#FFD17A': '#875508', '#FFDB91': '#875508', '#FFCF7D': '#875508', '#F7C858': '#875508',
  '#FBE4B3': '#875508', '#EDBC65': '#875508', '#F0BC63': '#875508', '#EBB14E': '#A66C13',
  '#DEB879': '#A66C13', '#CBB99C': '#75644F', '#CDB18D': '#907352', '#C7B7A5': '#75644F',
  '#736C64': '#6B7280', '#605B55': '#6B7280', '#706453': '#6B7280', '#67594A': '#6B7280',
  '#524638': '#6B7280', '#66564B': '#6B7280', '#534D47': '#9CA3AF', '#453C2C': '#9CA3AF',
  '#42342B': '#DEDAD2', '#161514F2': '#FFFFFFF2', '#FFE1A6': '#875508',
  '#17192C': '#F2F0FA', '#252A45': '#FFFFFF', '#4C5476': '#D3D2E4', '#707AA4': '#72768C',
  '#9DA9D6': '#636C96', '#F9E8BC': '#875508', '#F9C47D': '#875508', '#FF696A': '#BC382D',
  '#F2A90044': '#E7B55155', '#E8392944': '#E8392922',
  'rgba(31,29,28,0.8)': 'rgba(255,255,255,0.94)', 'rgba(31,29,28,0.9)': 'rgba(255,255,255,0.96)',
  'rgba(31,29,28,0.88)': 'rgba(255,255,255,0.96)', 'rgba(42,39,37,0.9)': 'rgba(222,218,210,0.96)',
  'rgba(42,39,37,0.7)': 'rgba(222,218,210,0.88)', 'rgba(22,21,20,0.88)': 'rgba(255,255,255,0.96)',
  'rgba(21,19,17,0.7)': 'rgba(255,255,255,0.92)', 'rgba(58,53,50,0.5)': 'rgba(229,231,235,0.8)',
  'rgba(112,91,67,0.35)': 'rgba(199,157,96,0.3)', 'rgba(28,25,23,0.4)': 'rgba(42,32,24,0.24)',
};

export function themeColor(colors: ThemeColors, value: string) {
 return colors === light ? premiumDayTints[value] ?? value : value;
}

export function useThemeWithPremium<T = undefined>(createStyles?: (colors: ThemeColors) => T) {
 const theme = useTheme();
 const colors = theme.mode === 'dark' ? dark : light;
 return { ...theme, colors, styles: createStyles ? createStyles(colors) : undefined as T };
}
