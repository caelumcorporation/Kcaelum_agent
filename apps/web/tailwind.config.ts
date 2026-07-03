import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Geist — body por defecto
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        // Big Shoulders Display — headlines de impacto y números display
        display: ["var(--font-display)", "ui-sans-serif", "sans-serif"],
        // Inter Tight — subtítulos / títulos de sección
        "display-sans": [
          "var(--font-display-sans)",
          "ui-sans-serif",
          "sans-serif",
        ],
        // Geist Mono — data, eyebrows, tablas
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        // ── Tokens semánticos (shadcn-compat, apuntan a vars v8) ──
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        background: "var(--background)",
        foreground: "var(--foreground)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
          bright: "var(--accent-bright)",
          glow: "var(--accent-glow)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        // ── Aliases v8 (preferidos en código nuevo) ──
        surface: "var(--bg-elevated)",
        "surface-soft": "var(--bg-soft)",
        cream: "var(--bg)",
        ink: "var(--fg)",
        "ink-muted": "var(--fg-muted)",
        "ink-faint": "var(--fg-faint)",
        // Ámbar de atención — token único
        warn: {
          DEFAULT: "var(--warn)",
          tint: "var(--warn-tint)",
          ink: "var(--warn-ink)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "14px",
        // Escala de radios v8 (fuente única de verdad)
        card: "var(--radius-card)",
        panel: "var(--radius-panel)",
        control: "var(--radius-control)",
      },
      keyframes: {
        "kc-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
        "kc-scroll": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "kc-pulse": "kc-pulse 2s ease-in-out infinite",
        "kc-scroll": "kc-scroll 40s linear infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
