import type { Config } from "tailwindcss";
import tailwindColors from 'tailwindcss/colors';

/* Every colour below reads a CSS variable that holds a bare `R G B` triple.
   The two themes live in app/globals.css: `:root` is light, `.dark` is the
   original dark palette. Writing them as `rgb(var(--x) / <alpha-value>)`
   keeps Tailwind's opacity modifiers (`bg-surface/80`) working. */
const rgb = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

const matchaGreen = {
  50: '#F3F5E8', 100: '#E6EBCF', 200: '#D3DDA7', 300: '#C3D383',
  400: '#ADBF60', 500: '#A2B650', 600: '#9AAE47', 700: '#85983D',
  800: '#586625', 900: '#3F491C', 950: '#262E12',
};

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    // lib/ holds class names too (see lib/jlpt.ts). Leaving it out silently
    // purged those colours and rendered blank header bands.
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Existing brand accent utilities share the Matcha Green scale.
        red: matchaGreen, orange: matchaGreen, amber: matchaGreen, yellow: matchaGreen,
        rose: matchaGreen, pink: matchaGreen,
        'premium-red': tailwindColors.red,
        'premium-orange': tailwindColors.orange,
        'premium-amber': tailwindColors.amber,
        'premium-yellow': tailwindColors.yellow,
        'premium-rose': tailwindColors.rose,
        'premium-pink': tailwindColors.pink,
        // ── Japanese Traditional Design System ─────────────────────────
        background: rgb("--c-background"),
        surface:    rgb("--c-surface"),
        "surface-2": rgb("--c-surface-2"),
        border:     rgb("--c-border"),

        primary:    rgb("--c-primary"),      // Matcha Green
        "primary-hover": rgb("--c-primary-hover"),
        "primary-glow": "var(--c-primary-glow)",

        accent:     rgb("--c-accent"),       // Matcha Green accent
        "accent-hover": rgb("--c-accent-hover"),
        "accent-glow": "var(--c-accent-glow)",

        success:    rgb("--c-success"),      // Matcha / Bamboo Green
        warning:    rgb("--c-warning"),      // Mikan / Orange
        danger:     rgb("--c-danger"),       // Tsubaki / Camellia Red

        // ── League Palette ───────────────────────────────────
        bronze:     rgb("--c-bronze"),
        silver:     rgb("--c-silver"),
        gold:       rgb("--c-gold"),
        platinum:   rgb("--c-platinum"),
        diamond:    rgb("--c-diamond"),

        // ── Text Scale ───────────────────────────────────────
        "text-primary":   rgb("--c-text-primary"),
        "text-secondary": rgb("--c-text-secondary"),
        "text-muted":     rgb("--c-text-muted"),
      },
      textColor: {
        primary: rgb('--c-primary-text'),
        accent: rgb('--c-accent-text'),
        'on-primary': rgb('--c-on-primary'),
      },
      backgroundColor: {
        white: rgb('--c-surface'),
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
        // Kanji tiles: a brush-like textbook face where the system has one.
        kanji: ["'Klee One'", "'Yu Kyokasho'", "'YuKyokasho'", "'Hiragino Mincho ProN'", "'Yu Mincho'", "'Noto Serif JP'", "serif"],
      },
      borderRadius: {
        DEFAULT: "0.5rem",
        lg: "0.75rem",
        xl: "1rem",
        "2xl": "1.5rem",
      },
      boxShadow: {
        glow:        "var(--shadow-glow)",
        "glow-sm":   "var(--shadow-glow-sm)",
        "glow-accent": "var(--shadow-glow-accent)",
        glass:       "var(--shadow-glass)",
      },
      backgroundImage: {
        "space-gradient":   "var(--gradient-space)",
        "primary-gradient": "var(--gradient-primary)",
        "accent-gradient":  "var(--gradient-accent)",
        "card-gradient":    "var(--gradient-card)",
      },
      animation: {
        "pulse-glow": "pulseGlow 2s ease-in-out infinite",
        "float":      "float 3s ease-in-out infinite",
        "slide-in":   "slideIn 0.3s ease-out",
        "fade-in":    "fadeIn 0.4s ease-out",
        // Score popups in the block game: rise and fade, then unmount.
        "float-up":   "floatUp 0.9s ease-out forwards",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { boxShadow: "var(--shadow-glow-sm)" },
          "50%":      { boxShadow: "var(--shadow-glow)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%":      { transform: "translateY(-6px)" },
        },
        slideIn: {
          from: { opacity: "0", transform: "translateY(-8px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          from: { opacity: "0" },
          to:   { opacity: "1" },
        },
        floatUp: {
          "0%":   { opacity: "0", transform: "translateY(6px) scale(0.9)" },
          "20%":  { opacity: "1", transform: "translateY(0) scale(1.05)" },
          "100%": { opacity: "0", transform: "translateY(-28px) scale(1)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
