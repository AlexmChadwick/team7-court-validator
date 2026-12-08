/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3f4f6",
        ink: "#1b1b1b",
        pine: "#005ea2",
        moss: "#005ea2",
        navy: "#112f4e",
        clay: "#b50909",
        wheat: "#f0f0f0",
        card: "#ffffff",
        sand: "#e6e6e6",
        gold: "#ffbe2e",

        // Redesign (src/app). Material 3 roles in one teal hue; strength, not new hues, shows importance.
        primary: {
          DEFAULT: "#23667A",
          hover: "#1A5566",
          strong: "#1A5566",
          container: "#C3E9F5",
          "container-hover": "#A9DDEE",
          on: "#FFFFFF",
          "on-container": "#0E3F4C",
          panel: "#DCEFF5",
        },
        surface: {
          DEFAULT: "#F6FAFB",
          low: "#EFF4F6",
          mid: "#E8EFF1",
          high: "#E1E9EC",
          hover: "#E1EEF1",
          bright: "#FFFFFF",
          on: "#161D1F",
          "on-variant": "#3F4A4E",
        },
        line: {
          DEFAULT: "#6F7A7E",
          soft: "#BFC8CC",
        },
        danger: {
          DEFAULT: "#BA1A1A",
          strong: "#8C1D18",
          container: "#FFDAD6",
          "on-container": "#410002",
          quote: "#FFEDEA",
          meta: "#73332D",
        },
        inverse: {
          DEFAULT: "#161D1F",
          hover: "#2C3538",
          chip: "#3F4A4E",
          "on-variant": "#C9D3D6",
          accent: "#8DCFE6",
        },
      },
      fontFamily: {
        serif: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        ui: ['"Atkinson Hyperlegible Next Variable"', "Segoe UI", "system-ui", "sans-serif"],
        sans: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      fontSize: {
        // Redesign type scale. Headings shrink with the window's width so a phone never needs to scroll sideways, and
        // with its height so a short laptop (720 or 768 tall) fits a screen without scrolling. vh, not dvh, so a
        // browser without dvh still gets a size.
        display: ["clamp(2rem, min(1.6rem + 3.2vw, 0.5rem + 6vh), 4rem)", { lineHeight: "1.06", letterSpacing: "-0.02em", fontWeight: "800" }],
        headline: ["clamp(1.875rem, min(1.6rem + 1.9vw, 0.75rem + 4.2vh), 3rem)", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "800" }],
        "title-lg": ["clamp(1.75rem, 1.4rem + 1.2vw, 2.75rem)", { lineHeight: "1.12", letterSpacing: "-0.01em", fontWeight: "800" }],
        title: ["clamp(1.5rem, 1.3rem + 0.6vw, 2rem)", { lineHeight: "1.15", fontWeight: "800" }],
        lead: ["clamp(1.125rem, 0.4rem + 1.9vh, 1.3125rem)", { lineHeight: "1.5" }],
        "body-lg": ["1.1875rem", { lineHeight: "1.5" }],
        body: ["1.125rem", { lineHeight: "1.5" }],
        label: ["1.0625rem", { lineHeight: "1.4" }],
        small: ["1rem", { lineHeight: "1.5" }],
        caption: ["0.9375rem", { lineHeight: "1.4" }],
      },
      boxShadow: {
        // Soft lift for white panels on the grey page, in place of a border.
        card: "0 1px 2px rgba(17, 47, 78, 0.06), 0 2px 8px rgba(17, 47, 78, 0.06)",
        sm: "none",
      },
      borderRadius: {
        xl: "0",
        "2xl": "0",
        "3xl": "0",
        full: "2px",
        // Redesign shapes: bigger surfaces get rounder corners.
        field: "16px",
        card: "20px",
        sheet: "28px",
        panel: "40px",
        pill: "9999px",
      },
      // Motion settings live in src/app/app.css, so CSS, these classes and src/app/ui/motion.ts share one set.
      transitionTimingFunction: {
        standard: "var(--ease-standard)",
        enter: "var(--ease-enter)",
        exit: "var(--ease-exit)",
      },
      transitionDuration: {
        short: "var(--dur-short)",
        medium: "var(--dur-medium)",
        long: "var(--dur-long)",
      },
      maxWidth: {
        measure: "36em",
        form: "1136px",
      },
    },
  },
  plugins: [],
};
