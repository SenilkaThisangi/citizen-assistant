/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        indigo: {
          DEFAULT: "#233D7B",
          dark: "#162A57",
          tint: "#E4E9F5"
        },
        cream: {
          DEFAULT: "#F5EBDD",
          light: "#FBF6EE"
        },
        madder: {
          DEFAULT: "#B5462F"
        },
        turmeric: {
          DEFAULT: "#E2A52F"
        },
        ink: {
          DEFAULT: "#1B1F2A",
          muted: "#5A5248",
          line: "#E2D6C3"
        },
        ok: {
          bg: "#E3F2E7",
          fg: "#1F6B3F"
        },
        warn: {
          bg: "#FCEFD6",
          fg: "#8A5300"
        },
        bad: {
          bg: "#FBE6E1",
          fg: "#9E2F1E"
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        },
        verified: {
          DEFAULT: "#1F6B3F",
          bg: "#E3F2E7",
          border: "#B7DFC3"
        },
        warning: {
          DEFAULT: "#8A5300",
          bg: "#FCEFD6",
          border: "#F0CF97"
        },
        danger: {
          DEFAULT: "#9E2F1E",
          bg: "#FBE6E1",
          border: "#EEB8AC"
        }
      },
      fontFamily: {
        sans: [
          "Inter",
          "Noto Sans",
          "Noto Sans Sinhala",
          "Noto Sans Tamil",
          "system-ui",
          "sans-serif"
        ]
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)"
      }
    }
  },
  plugins: []
};
