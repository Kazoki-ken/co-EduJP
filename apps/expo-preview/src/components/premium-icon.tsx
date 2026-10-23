import Svg, { Path, type SvgProps } from 'react-native-svg';
import { useTheme } from '../lib/theme';

export const PREMIUM_STAR_PATH = 'M85 146 L173 161 C185 164 191 161 200 148 L245 84 C250 77 255 76 257 85 L261 117 C265 142 270 151 285 146 L421 101 L225 225 C207 237 196 247 201 250 C205 253 215 249 226 244 L286 219 L333 284 C339 292 334 296 324 293 L244 279 C231 275 225 277 219 286 L173 353 C167 362 162 362 161 351 L153 300 C151 281 146 278 133 282 L60 306 L194 216 C214 202 224 190 214 189 C211 188 206 190 200 192 L131 221 L84 155 C79 148 81 145 85 146 Z';

export function PremiumIcon({ size = 20, color, ...props }: SvgProps & { size?: number }) {
  const { colors } = useTheme();
  return <Svg width={size} height={size} viewBox="50 70 380 300" accessibilityRole="image" accessibilityLabel="Premium" {...props}><Path d={PREMIUM_STAR_PATH} fill={color ?? colors.accent} /></Svg>;
}
