export type ThemeGroup =
  | "Minimal & Clean"
  | "Colorful"
  | "Branded"
  | "Creative"
  | "Dark & Deep";

export interface ThemePalette {
  primary: string;
  background: string;
  accent: string;
  muted: string;
  card?: string;
  foreground?: string;
}

export interface ThemeConfig {
  name: string;
  title: string;
  group: ThemeGroup;
  primaryLight: string;
  primaryDark: string;
  fontSans: string;
  light: ThemePalette;
  dark: ThemePalette;
}

export const themes: ThemeConfig[] = [
  // ── Minimal & Clean ──────────────────────────────────────────────────────────
  {
    name: "default",
    title: "Default",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.2050 0 0)",
    primaryDark: "oklch(0.9220 0 0)",
    fontSans: "ui-sans-serif, system-ui, sans-serif",
    light: {
      primary: "oklch(0.2050 0 0)",
      background: "oklch(1 0 0)",
      accent: "oklch(0.96 0 0)",
      muted: "oklch(0.96 0 0)",
    },
    dark: {
      primary: "oklch(0.9220 0 0)",
      background: "oklch(0.145 0 0)",
      accent: "oklch(0.269 0 0)",
      muted: "oklch(0.269 0 0)",
    },
  },
  {
    name: "mocha-mousse",
    title: "Mocha Mousse",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.61 0.06 44.36)",
    primaryDark: "oklch(0.73 0.05 52.33)",
    fontSans: "DM Sans, sans-serif",
    light: {
      primary: "oklch(0.61 0.06 44.36)",
      background: "oklch(0.98 0.01 45)",
      accent: "oklch(0.90 0.03 45)",
      muted: "oklch(0.94 0.02 45)",
    },
    dark: {
      primary: "oklch(0.73 0.05 52.33)",
      background: "oklch(0.18 0.02 45)",
      accent: "oklch(0.29 0.03 45)",
      muted: "oklch(0.23 0.02 45)",
    },
  },
  {
    name: "mono",
    title: "Mono",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.56 0 0)",
    primaryDark: "oklch(0.56 0 0)",
    fontSans: "Geist Mono, monospace",
    light: {
      primary: "oklch(0.56 0 0)",
      background: "oklch(0.99 0 0)",
      accent: "oklch(0.90 0 0)",
      muted: "oklch(0.95 0 0)",
    },
    dark: {
      primary: "oklch(0.56 0 0)",
      background: "oklch(0.13 0 0)",
      accent: "oklch(0.26 0 0)",
      muted: "oklch(0.20 0 0)",
    },
  },
  {
    name: "modern-minimal",
    title: "Modern Minimal",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.62 0.19 259.81)",
    primaryDark: "oklch(0.62 0.19 259.81)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.62 0.19 259.81)",
      background: "oklch(0.98 0.01 255)",
      accent: "oklch(0.91 0.03 255)",
      muted: "oklch(0.94 0.02 255)",
    },
    dark: {
      primary: "oklch(0.62 0.19 259.81)",
      background: "oklch(0.16 0.03 255)",
      accent: "oklch(0.27 0.04 255)",
      muted: "oklch(0.22 0.03 255)",
    },
  },
  {
    name: "amber-minimal",
    title: "Amber Minimal",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.77 0.16 70.08)",
    primaryDark: "oklch(0.77 0.16 70.08)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.77 0.16 70.08)",
      background: "oklch(0.99 0.01 85)",
      accent: "oklch(0.92 0.05 75)",
      muted: "oklch(0.95 0.02 80)",
    },
    dark: {
      primary: "oklch(0.77 0.16 70.08)",
      background: "oklch(0.18 0.02 70)",
      accent: "oklch(0.28 0.04 70)",
      muted: "oklch(0.24 0.03 70)",
    },
  },
  {
    name: "clean-slate",
    title: "Clean Slate",
    group: "Minimal & Clean",
    primaryLight: "oklch(0.59 0.2 277.12)",
    primaryDark: "oklch(0.68 0.16 276.93)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.59 0.2 277.12)",
      background: "oklch(0.97 0.01 240)",
      accent: "oklch(0.90 0.03 240)",
      muted: "oklch(0.93 0.02 240)",
    },
    dark: {
      primary: "oklch(0.68 0.16 276.93)",
      background: "oklch(0.16 0.02 240)",
      accent: "oklch(0.26 0.03 240)",
      muted: "oklch(0.21 0.02 240)",
    },
  },

  // ── Colorful ─────────────────────────────────────────────────────────────────
  {
    name: "catppuccin",
    title: "Catppuccin",
    group: "Colorful",
    primaryLight: "oklch(0.55 0.25 297.02)",
    primaryDark: "oklch(0.79 0.12 304.77)",
    fontSans: "Montserrat, sans-serif",
    light: {
      primary: "oklch(0.55 0.25 297.02)",
      background: "oklch(0.96 0.01 264.53)",
      accent: "oklch(0.68 0.14 235.38)",
      muted: "oklch(0.91 0.01 264.51)",
    },
    dark: {
      primary: "oklch(0.79 0.12 304.77)",
      background: "oklch(0.23 0.02 265)",
      accent: "oklch(0.68 0.14 235.38)",
      muted: "oklch(0.31 0.02 265)",
    },
  },
  {
    name: "bubblegum",
    title: "Bubblegum",
    group: "Colorful",
    primaryLight: "oklch(0.62 0.18 348.14)",
    primaryDark: "oklch(0.92 0.08 87.67)",
    fontSans: "Poppins, sans-serif",
    light: {
      primary: "oklch(0.62 0.18 348.14)",
      background: "oklch(0.98 0.02 345)",
      accent: "oklch(0.91 0.06 345)",
      muted: "oklch(0.94 0.03 345)",
    },
    dark: {
      primary: "oklch(0.92 0.08 87.67)",
      background: "oklch(0.18 0.03 345)",
      accent: "oklch(0.28 0.05 345)",
      muted: "oklch(0.23 0.04 345)",
    },
  },
  {
    name: "nature",
    title: "Nature",
    group: "Colorful",
    primaryLight: "oklch(0.52 0.13 144.17)",
    primaryDark: "oklch(0.67 0.16 144.21)",
    fontSans: "Montserrat, sans-serif",
    light: {
      primary: "oklch(0.52 0.13 144.17)",
      background: "oklch(0.97 0.02 140)",
      accent: "oklch(0.89 0.05 140)",
      muted: "oklch(0.93 0.03 140)",
    },
    dark: {
      primary: "oklch(0.67 0.16 144.21)",
      background: "oklch(0.16 0.03 140)",
      accent: "oklch(0.28 0.05 140)",
      muted: "oklch(0.22 0.04 140)",
    },
  },
  {
    name: "ocean-breeze",
    title: "Ocean Breeze",
    group: "Colorful",
    primaryLight: "oklch(0.72 0.19 149.58)",
    primaryDark: "oklch(0.77 0.15 163.22)",
    fontSans: "DM Sans, sans-serif",
    light: {
      primary: "oklch(0.72 0.19 149.58)",
      background: "oklch(0.97 0.02 180)",
      accent: "oklch(0.89 0.05 180)",
      muted: "oklch(0.93 0.03 180)",
    },
    dark: {
      primary: "oklch(0.77 0.15 163.22)",
      background: "oklch(0.16 0.04 185)",
      accent: "oklch(0.28 0.06 185)",
      muted: "oklch(0.22 0.04 185)",
    },
  },
  {
    name: "sunset-horizon",
    title: "Sunset Horizon",
    group: "Colorful",
    primaryLight: "oklch(0.74 0.16 34.71)",
    primaryDark: "oklch(0.74 0.16 34.71)",
    fontSans: "Montserrat, sans-serif",
    light: {
      primary: "oklch(0.74 0.16 34.71)",
      background: "oklch(0.98 0.02 40)",
      accent: "oklch(0.90 0.06 40)",
      muted: "oklch(0.94 0.03 40)",
    },
    dark: {
      primary: "oklch(0.74 0.16 34.71)",
      background: "oklch(0.18 0.03 35)",
      accent: "oklch(0.30 0.06 35)",
      muted: "oklch(0.24 0.04 35)",
    },
  },
  {
    name: "pastel-dreams",
    title: "Pastel Dreams",
    group: "Colorful",
    primaryLight: "oklch(0.71 0.16 293.54)",
    primaryDark: "oklch(0.79 0.12 295.75)",
    fontSans: "Open Sans, sans-serif",
    light: {
      primary: "oklch(0.71 0.16 293.54)",
      background: "oklch(0.98 0.02 300)",
      accent: "oklch(0.90 0.05 300)",
      muted: "oklch(0.94 0.03 300)",
    },
    dark: {
      primary: "oklch(0.79 0.12 295.75)",
      background: "oklch(0.18 0.03 300)",
      accent: "oklch(0.29 0.05 300)",
      muted: "oklch(0.23 0.04 300)",
    },
  },
  {
    name: "perpetuity",
    title: "Perpetuity",
    group: "Colorful",
    primaryLight: "oklch(0.56 0.09 203.28)",
    primaryDark: "oklch(0.85 0.13 195.04)",
    fontSans: "Courier New, monospace",
    light: {
      primary: "oklch(0.56 0.09 203.28)",
      background: "oklch(0.97 0.01 200)",
      accent: "oklch(0.89 0.04 200)",
      muted: "oklch(0.93 0.02 200)",
    },
    dark: {
      primary: "oklch(0.85 0.13 195.04)",
      background: "oklch(0.17 0.03 200)",
      accent: "oklch(0.28 0.05 200)",
      muted: "oklch(0.23 0.03 200)",
    },
  },
  {
    name: "tangerine",
    title: "Tangerine",
    group: "Colorful",
    primaryLight: "oklch(0.64 0.17 36.44)",
    primaryDark: "oklch(0.64 0.17 36.44)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.64 0.17 36.44)",
      background: "oklch(0.98 0.02 45)",
      accent: "oklch(0.90 0.06 45)",
      muted: "oklch(0.94 0.03 45)",
    },
    dark: {
      primary: "oklch(0.64 0.17 36.44)",
      background: "oklch(0.18 0.03 40)",
      accent: "oklch(0.30 0.06 40)",
      muted: "oklch(0.23 0.04 40)",
    },
  },
  {
    name: "solar-dusk",
    title: "Solar Dusk",
    group: "Colorful",
    primaryLight: "oklch(0.56 0.15 49)",
    primaryDark: "oklch(0.7 0.19 47.6)",
    fontSans: "Oxanium, sans-serif",
    light: {
      primary: "oklch(0.56 0.15 49)",
      background: "oklch(0.97 0.02 50)",
      accent: "oklch(0.88 0.06 50)",
      muted: "oklch(0.93 0.03 50)",
    },
    dark: {
      primary: "oklch(0.7 0.19 47.6)",
      background: "oklch(0.17 0.03 45)",
      accent: "oklch(0.30 0.06 45)",
      muted: "oklch(0.23 0.04 45)",
    },
  },
  {
    name: "candyland",
    title: "Candyland",
    group: "Colorful",
    primaryLight: "oklch(0.87 0.07 7.09)",
    primaryDark: "oklch(0.8 0.14 349.23)",
    fontSans: "Poppins, sans-serif",
    light: {
      primary: "oklch(0.87 0.07 7.09)",
      background: "oklch(0.98 0.01 10)",
      accent: "oklch(0.92 0.04 10)",
      muted: "oklch(0.95 0.02 10)",
    },
    dark: {
      primary: "oklch(0.8 0.14 349.23)",
      background: "oklch(0.17 0.03 350)",
      accent: "oklch(0.27 0.05 350)",
      muted: "oklch(0.22 0.04 350)",
    },
  },
  {
    name: "northern-lights",
    title: "Northern Lights",
    group: "Colorful",
    primaryLight: "oklch(0.65 0.15 150.31)",
    primaryDark: "oklch(0.65 0.15 150.31)",
    fontSans: "Plus Jakarta Sans, sans-serif",
    light: {
      primary: "oklch(0.65 0.15 150.31)",
      background: "oklch(0.97 0.02 160)",
      accent: "oklch(0.89 0.06 160)",
      muted: "oklch(0.93 0.03 160)",
    },
    dark: {
      primary: "oklch(0.65 0.15 150.31)",
      background: "oklch(0.15 0.04 170)",
      accent: "oklch(0.29 0.08 170)",
      muted: "oklch(0.22 0.05 170)",
    },
  },

  // ── Branded ──────────────────────────────────────────────────────────────────
  {
    name: "claude",
    title: "Claude",
    group: "Branded",
    primaryLight: "oklch(0.62 0.14 39.04)",
    primaryDark: "oklch(0.67 0.13 38.76)",
    fontSans: "system-ui, sans-serif",
    light: {
      primary: "oklch(0.62 0.14 39.04)",
      background: "oklch(0.98 0.01 45)",
      accent: "oklch(0.91 0.03 40)",
      muted: "oklch(0.94 0.02 45)",
    },
    dark: {
      primary: "oklch(0.67 0.13 38.76)",
      background: "oklch(0.17 0.02 40)",
      accent: "oklch(0.27 0.03 40)",
      muted: "oklch(0.22 0.02 40)",
    },
  },
  {
    name: "vercel",
    title: "Vercel",
    group: "Branded",
    primaryLight: "oklch(0 0 0)",
    primaryDark: "oklch(1 0 0)",
    fontSans: "Geist, sans-serif",
    light: {
      primary: "oklch(0 0 0)",
      background: "oklch(1 0 0)",
      accent: "oklch(0.92 0 0)",
      muted: "oklch(0.95 0 0)",
    },
    dark: {
      primary: "oklch(1 0 0)",
      background: "oklch(0 0 0)",
      accent: "oklch(0.25 0 0)",
      muted: "oklch(0.18 0 0)",
    },
  },
  {
    name: "t3-chat",
    title: "T3 Chat",
    group: "Branded",
    primaryLight: "oklch(0.53 0.14 355.2)",
    primaryDark: "oklch(0.46 0.19 4.1)",
    fontSans: "system-ui, sans-serif",
    light: {
      primary: "oklch(0.53 0.14 355.2)",
      background: "oklch(0.97 0.01 350)",
      accent: "oklch(0.89 0.04 350)",
      muted: "oklch(0.93 0.02 350)",
    },
    dark: {
      primary: "oklch(0.46 0.19 4.1)",
      background: "oklch(0.16 0.03 355)",
      accent: "oklch(0.28 0.05 355)",
      muted: "oklch(0.22 0.03 355)",
    },
  },
  {
    name: "twitter",
    title: "Twitter",
    group: "Branded",
    primaryLight: "oklch(0.67 0.16 245)",
    primaryDark: "oklch(0.67 0.16 245.01)",
    fontSans: "Open Sans, sans-serif",
    light: {
      primary: "oklch(0.67 0.16 245)",
      background: "oklch(0.98 0.01 245)",
      accent: "oklch(0.91 0.04 245)",
      muted: "oklch(0.94 0.02 245)",
    },
    dark: {
      primary: "oklch(0.67 0.16 245.01)",
      background: "oklch(0.15 0.03 245)",
      accent: "oklch(0.27 0.04 245)",
      muted: "oklch(0.21 0.02 245)",
    },
  },
  {
    name: "bold-tech",
    title: "Bold Tech",
    group: "Branded",
    primaryLight: "oklch(0.61 0.22 292.72)",
    primaryDark: "oklch(0.61 0.22 292.72)",
    fontSans: "Roboto, sans-serif",
    light: {
      primary: "oklch(0.61 0.22 292.72)",
      background: "oklch(0.98 0.01 290)",
      accent: "oklch(0.91 0.04 290)",
      muted: "oklch(0.94 0.02 290)",
    },
    dark: {
      primary: "oklch(0.61 0.22 292.72)",
      background: "oklch(0.16 0.03 290)",
      accent: "oklch(0.26 0.05 290)",
      muted: "oklch(0.22 0.04 290)",
    },
  },
  {
    name: "supabase",
    title: "Supabase",
    group: "Branded",
    primaryLight: "oklch(0.83 0.13 160.91)",
    primaryDark: "oklch(0.44 0.1 156.76)",
    fontSans: "Outfit, sans-serif",
    light: {
      primary: "oklch(0.83 0.13 160.91)",
      background: "oklch(0.98 0.01 160)",
      accent: "oklch(0.90 0.04 160)",
      muted: "oklch(0.94 0.02 160)",
    },
    dark: {
      primary: "oklch(0.44 0.1 156.76)",
      background: "oklch(0.15 0.02 160)",
      accent: "oklch(0.27 0.04 160)",
      muted: "oklch(0.21 0.02 160)",
    },
  },
  {
    name: "twitch",
    title: "Twitch",
    group: "Branded",
    primaryLight: "oklch(0.54 0.24 292)",
    primaryDark: "oklch(0.60 0.22 292)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.54 0.24 292)",
      background: "oklch(0.98 0.01 290)",
      accent: "oklch(0.90 0.05 290)",
      muted: "oklch(0.94 0.02 290)",
    },
    dark: {
      primary: "oklch(0.60 0.22 292)",
      background: "oklch(0.15 0.04 290)",
      accent: "oklch(0.28 0.06 290)",
      muted: "oklch(0.21 0.04 290)",
    },
  },
  {
    name: "kick",
    title: "Kick",
    group: "Branded",
    primaryLight: "oklch(0.75 0.26 135)",
    primaryDark: "oklch(0.83 0.28 135)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.75 0.26 135)",
      background: "oklch(0.98 0.01 135)",
      accent: "oklch(0.90 0.06 135)",
      muted: "oklch(0.94 0.03 135)",
    },
    dark: {
      primary: "oklch(0.83 0.28 135)",
      background: "oklch(0.14 0.02 135)",
      accent: "oklch(0.28 0.06 135)",
      muted: "oklch(0.21 0.03 135)",
    },
  },
  {
    name: "spotify",
    title: "Spotify",
    group: "Branded",
    primaryLight: "oklch(0.64 0.20 155)",
    primaryDark: "oklch(0.68 0.20 155)",
    fontSans: "Montserrat, sans-serif",
    light: {
      primary: "oklch(0.64 0.20 155)",
      background: "oklch(0.98 0.01 155)",
      accent: "oklch(0.90 0.05 155)",
      muted: "oklch(0.94 0.02 155)",
    },
    dark: {
      primary: "oklch(0.68 0.20 155)",
      background: "oklch(0.13 0.02 155)",
      accent: "oklch(0.26 0.04 155)",
      muted: "oklch(0.20 0.02 155)",
    },
  },
  {
    name: "stripe",
    title: "Stripe",
    group: "Branded",
    primaryLight: "oklch(0.55 0.24 280)",
    primaryDark: "oklch(0.65 0.22 280)",
    fontSans: "system-ui, sans-serif",
    light: {
      primary: "oklch(0.55 0.24 280)",
      background: "oklch(0.98 0.01 270)",
      accent: "oklch(0.90 0.04 270)",
      muted: "oklch(0.94 0.02 270)",
    },
    dark: {
      primary: "oklch(0.65 0.22 280)",
      background: "oklch(0.16 0.03 270)",
      accent: "oklch(0.28 0.05 270)",
      muted: "oklch(0.22 0.03 270)",
    },
  },
  {
    name: "github",
    title: "GitHub",
    group: "Branded",
    primaryLight: "oklch(0.52 0.16 145)",
    primaryDark: "oklch(0.62 0.16 145)",
    fontSans: "system-ui, sans-serif",
    light: {
      primary: "oklch(0.52 0.16 145)",
      background: "oklch(0.98 0.01 240)",
      accent: "oklch(0.90 0.03 240)",
      muted: "oklch(0.94 0.02 240)",
    },
    dark: {
      primary: "oklch(0.62 0.16 145)",
      background: "oklch(0.15 0.02 240)",
      accent: "oklch(0.26 0.03 240)",
      muted: "oklch(0.21 0.02 240)",
    },
  },

  // ── Creative ─────────────────────────────────────────────────────────────────
  {
    name: "cyberpunk",
    title: "Cyberpunk",
    group: "Creative",
    primaryLight: "oklch(0.67 0.29 341.41)",
    primaryDark: "oklch(0.67 0.29 341.41)",
    fontSans: "Outfit, sans-serif",
    light: {
      primary: "oklch(0.67 0.29 341.41)",
      background: "oklch(0.96 0.03 95)",
      accent: "oklch(0.85 0.22 135)",
      muted: "oklch(0.90 0.05 95)",
    },
    dark: {
      primary: "oklch(0.67 0.29 341.41)",
      background: "oklch(0.14 0.05 290)",
      accent: "oklch(0.85 0.22 135)",
      muted: "oklch(0.24 0.08 290)",
    },
  },
  {
    name: "neo-brutalism",
    title: "Neo Brutalism",
    group: "Creative",
    primaryLight: "oklch(0.65 0.24 26.97)",
    primaryDark: "oklch(0.70 0.19 23.19)",
    fontSans: "DM Sans, sans-serif",
    light: {
      primary: "oklch(0.65 0.24 26.97)",
      background: "oklch(0.98 0.02 85)",
      accent: "oklch(0.88 0.07 85)",
      muted: "oklch(0.92 0.04 85)",
    },
    dark: {
      primary: "oklch(0.70 0.19 23.19)",
      background: "oklch(0.16 0.03 25)",
      accent: "oklch(0.29 0.06 25)",
      muted: "oklch(0.23 0.04 25)",
    },
  },
  {
    name: "doom-64",
    title: "Doom 64",
    group: "Creative",
    primaryLight: "oklch(0.5 0.19 27.48)",
    primaryDark: "oklch(0.61 0.21 27.03)",
    fontSans: "Oxanium, sans-serif",
    light: {
      primary: "oklch(0.5 0.19 27.48)",
      background: "oklch(0.96 0.01 30)",
      accent: "oklch(0.88 0.04 30)",
      muted: "oklch(0.92 0.02 30)",
    },
    dark: {
      primary: "oklch(0.61 0.21 27.03)",
      background: "oklch(0.15 0.03 25)",
      accent: "oklch(0.30 0.08 25)",
      muted: "oklch(0.22 0.05 25)",
    },
  },
  {
    name: "kodama-grove",
    title: "Kodama Grove",
    group: "Creative",
    primaryLight: "oklch(0.67 0.11 118.91)",
    primaryDark: "oklch(0.68 0.06 132.45)",
    fontSans: "Merriweather, serif",
    light: {
      primary: "oklch(0.67 0.11 118.91)",
      background: "oklch(0.97 0.02 115)",
      accent: "oklch(0.88 0.05 115)",
      muted: "oklch(0.93 0.03 115)",
    },
    dark: {
      primary: "oklch(0.68 0.06 132.45)",
      background: "oklch(0.17 0.03 120)",
      accent: "oklch(0.28 0.04 120)",
      muted: "oklch(0.23 0.03 120)",
    },
  },
  {
    name: "quantum-rose",
    title: "Quantum Rose",
    group: "Creative",
    primaryLight: "oklch(0.6 0.24 0.13)",
    primaryDark: "oklch(0.75 0.23 332.02)",
    fontSans: "Poppins, sans-serif",
    light: {
      primary: "oklch(0.6 0.24 0.13)",
      background: "oklch(0.98 0.02 350)",
      accent: "oklch(0.90 0.06 350)",
      muted: "oklch(0.94 0.03 350)",
    },
    dark: {
      primary: "oklch(0.75 0.23 332.02)",
      background: "oklch(0.17 0.04 340)",
      accent: "oklch(0.29 0.07 340)",
      muted: "oklch(0.23 0.05 340)",
    },
  },
  {
    name: "elegant-luxury",
    title: "Elegant Luxury",
    group: "Creative",
    primaryLight: "oklch(0.47 0.15 24.94)",
    primaryDark: "oklch(0.51 0.19 27.52)",
    fontSans: "Poppins, sans-serif",
    light: {
      primary: "oklch(0.47 0.15 24.94)",
      background: "oklch(0.98 0.01 40)",
      accent: "oklch(0.89 0.04 40)",
      muted: "oklch(0.94 0.02 40)",
    },
    dark: {
      primary: "oklch(0.51 0.19 27.52)",
      background: "oklch(0.16 0.02 35)",
      accent: "oklch(0.28 0.04 35)",
      muted: "oklch(0.22 0.03 35)",
    },
  },
  {
    name: "claymorphism",
    title: "Claymorphism",
    group: "Creative",
    primaryLight: "oklch(0.59 0.2 277.12)",
    primaryDark: "oklch(0.68 0.16 276.93)",
    fontSans: "Plus Jakarta Sans, sans-serif",
    light: {
      primary: "oklch(0.59 0.2 277.12)",
      background: "oklch(0.96 0.02 275)",
      accent: "oklch(0.88 0.05 275)",
      muted: "oklch(0.92 0.03 275)",
    },
    dark: {
      primary: "oklch(0.68 0.16 276.93)",
      background: "oklch(0.18 0.03 275)",
      accent: "oklch(0.28 0.05 275)",
      muted: "oklch(0.23 0.04 275)",
    },
  },
  {
    name: "retro-arcade",
    title: "Retro Arcade",
    group: "Creative",
    primaryLight: "oklch(0.59 0.2 355.89)",
    primaryDark: "oklch(0.59 0.2 355.89)",
    fontSans: "Outfit, sans-serif",
    light: {
      primary: "oklch(0.59 0.2 355.89)",
      background: "oklch(0.97 0.02 350)",
      accent: "oklch(0.88 0.07 350)",
      muted: "oklch(0.92 0.04 350)",
    },
    dark: {
      primary: "oklch(0.59 0.2 355.89)",
      background: "oklch(0.15 0.04 355)",
      accent: "oklch(0.29 0.08 355)",
      muted: "oklch(0.22 0.05 355)",
    },
  },
  {
    name: "vintage-paper",
    title: "Vintage Paper",
    group: "Creative",
    primaryLight: "oklch(0.62 0.08 65.54)",
    primaryDark: "oklch(0.73 0.06 66.7)",
    fontSans: "Libre Baskerville, serif",
    light: {
      primary: "oklch(0.62 0.08 65.54)",
      background: "oklch(0.96 0.03 75)",
      accent: "oklch(0.88 0.05 75)",
      muted: "oklch(0.92 0.03 75)",
    },
    dark: {
      primary: "oklch(0.73 0.06 66.7)",
      background: "oklch(0.20 0.02 70)",
      accent: "oklch(0.30 0.04 70)",
      muted: "oklch(0.25 0.03 70)",
    },
  },
  {
    name: "windows-98",
    title: "Windows 98",
    group: "Creative",
    primaryLight: "oklch(0.2711 0.1879 264.0520)",
    primaryDark: "oklch(0.2711 0.1879 264.0520)",
    fontSans: "Pixelify Sans, sans-serif",
    light: {
      primary: "oklch(0.2711 0.1879 264.0520)",
      background: "oklch(0.5431 0.0927 194.7689)",
      accent: "oklch(0.8078 0 0)",
      muted: "oklch(0.5999 0 0)",
    },
    dark: {
      primary: "oklch(0.2711 0.1879 264.0520)",
      background: "oklch(0.5431 0.0927 194.7689)",
      accent: "oklch(0.8078 0 0)",
      muted: "oklch(0.5999 0 0)",
    },
  },

  // ── Dark & Deep ──────────────────────────────────────────────────────────────
  {
    name: "cosmic-night",
    title: "Cosmic Night",
    group: "Dark & Deep",
    primaryLight: "oklch(0.54 0.18 288.03)",
    primaryDark: "oklch(0.72 0.16 290.40)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.54 0.18 288.03)",
      background: "oklch(0.96 0.02 285)",
      accent: "oklch(0.88 0.05 285)",
      muted: "oklch(0.92 0.03 285)",
    },
    dark: {
      primary: "oklch(0.72 0.16 290.40)",
      background: "oklch(0.15 0.04 285)",
      accent: "oklch(0.28 0.07 285)",
      muted: "oklch(0.22 0.05 285)",
    },
  },
  {
    name: "midnight-bloom",
    title: "Midnight Bloom",
    group: "Dark & Deep",
    primaryLight: "oklch(0.57 0.20 283.08)",
    primaryDark: "oklch(0.57 0.20 283.08)",
    fontSans: "Montserrat, sans-serif",
    light: {
      primary: "oklch(0.57 0.20 283.08)",
      background: "oklch(0.97 0.02 280)",
      accent: "oklch(0.89 0.05 280)",
      muted: "oklch(0.93 0.03 280)",
    },
    dark: {
      primary: "oklch(0.57 0.20 283.08)",
      background: "oklch(0.15 0.04 285)",
      accent: "oklch(0.29 0.07 285)",
      muted: "oklch(0.22 0.05 285)",
    },
  },
  {
    name: "graphite",
    title: "Graphite",
    group: "Dark & Deep",
    primaryLight: "oklch(0.49 0 0)",
    primaryDark: "oklch(0.71 0 0)",
    fontSans: "Inter, sans-serif",
    light: {
      primary: "oklch(0.49 0 0)",
      background: "oklch(0.97 0 0)",
      accent: "oklch(0.88 0 0)",
      muted: "oklch(0.92 0 0)",
    },
    dark: {
      primary: "oklch(0.71 0 0)",
      background: "oklch(0.15 0 0)",
      accent: "oklch(0.28 0 0)",
      muted: "oklch(0.22 0 0)",
    },
  },
  {
    name: "caffeine",
    title: "Caffeine",
    group: "Dark & Deep",
    primaryLight: "oklch(0.43 0.04 41.99)",
    primaryDark: "oklch(0.92 0.05 66.17)",
    fontSans: "system-ui, sans-serif",
    light: {
      primary: "oklch(0.43 0.04 41.99)",
      background: "oklch(0.97 0.01 50)",
      accent: "oklch(0.89 0.03 45)",
      muted: "oklch(0.93 0.02 45)",
    },
    dark: {
      primary: "oklch(0.92 0.05 66.17)",
      background: "oklch(0.18 0.02 45)",
      accent: "oklch(0.28 0.03 45)",
      muted: "oklch(0.23 0.02 45)",
    },
  },
  {
    name: "starry-night",
    title: "Starry Night",
    group: "Dark & Deep",
    primaryLight: "oklch(0.48 0.12 263.38)",
    primaryDark: "oklch(0.48 0.12 263.38)",
    fontSans: "Libre Baskerville, serif",
    light: {
      primary: "oklch(0.48 0.12 263.38)",
      background: "oklch(0.97 0.01 260)",
      accent: "oklch(0.89 0.04 260)",
      muted: "oklch(0.93 0.02 260)",
    },
    dark: {
      primary: "oklch(0.48 0.12 263.38)",
      background: "oklch(0.14 0.03 260)",
      accent: "oklch(0.27 0.05 260)",
      muted: "oklch(0.21 0.03 260)",
    },
  },
];

// Sort themes alphabetically by title, but keep default first
const [defaultThemeConfig, ...otherThemes] = themes;
export const sortedThemes: ThemeConfig[] = defaultThemeConfig
  ? [
      defaultThemeConfig,
      ...otherThemes.sort((a, b) => a.title.localeCompare(b.title)),
    ]
  : [];

export const themeNames = themes.map((t) => t.name);

// Generate all theme values for next-themes (name-light and name-dark variants)
export const allThemeValues = themes.flatMap((t) => [
  `${t.name}-light`,
  `${t.name}-dark`,
]);

// Default theme
export const DEFAULT_THEME = "default-dark";
