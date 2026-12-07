import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { D } from './palette';

/** Line icons drawn exactly as in the Darslar design boards (24×24, round caps). */
type IconProps = { size?: number; color?: string; width?: number };

export function BackIcon({ size = 22, color = D.text, width = 2.2 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M15 18l-6-6 6-6" /></Svg>;
}

export function FullscreenIcon({ size = 18, color = D.text, width = 2.4 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></Svg>;
}

export function ExitFullscreenIcon({ size = 18, color = D.text, width = 2.4 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></Svg>;
}

export function MicIcon({ size = 18, color = D.onPrimary, width = 2.4 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"><Rect x={9} y={3} width={6} height={11} rx={3} /><Path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Svg>;
}

/** «Gapni takrorlash»: two arrows going round. */
export function RepeatIcon({ size = 20, color = D.text, width = 2.2 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" /></Svg>;
}

export function CloseIcon({ size = 20, color = D.text, width = 2.4 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"><Path d="M6 6l12 12M18 6L6 18" /></Svg>;
}

export function ForwardIcon({ size = 20, color = D.text, width = 2.4 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M9 6l6 6-6 6" /></Svg>;
}

export function PauseIcon({ size = 22, color = D.text }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Rect x={6} y={5} width={4} height={14} rx={1} /><Rect x={14} y={5} width={4} height={14} rx={1} /></Svg>;
}

export function PlayIcon({ size = 22, color = D.text }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></Svg>;
}

/** «Asl ovozni eshitish»: a speaker with one wave. */
export function SpeakerIcon({ size = 24, color = D.text, width = 2.2 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Path d="M4 10v4h4l5 4V6L8 10z" /><Path d="M16 9a4 4 0 0 1 0 6" /></Svg>;
}

/** «Mening yozuvimni eshitish»: a person. */
export function PersonIcon({ size = 24, color = D.text, width = 2.2 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Circle cx={12} cy={8} r={4} /><Path d="M4 20a8 8 0 0 1 16 0" /></Svg>;
}

/** «Subtitr paneli»: the screen split, a panel on the right (design «Uzun 4»). */
export function PanelIcon({ size = 20, color = D.text, width = 2.2 }: IconProps) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><Rect x={3} y={5} width={18} height={14} rx={2.5} /><Path d="M14 5v14M16.5 9h2M16.5 12h2M16.5 15h2" /></Svg>;
}
