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
      },
    },
  },
  plugins: [],
};
