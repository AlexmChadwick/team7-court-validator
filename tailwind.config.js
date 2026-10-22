/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe6",
        ink: "#1c1915",
        pine: "#1b4338",
        moss: "#2d6a4f",
        clay: "#8c2f2b",
        wheat: "#e7d7b1",
        card: "#fffdf8",
        sand: "#e7e1d4",
      },
      fontFamily: {
        serif: ['"Iowan Old Style"', "Palatino", "Georgia", "serif"],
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
        card: "0 1px 0 rgba(28,25,21,0.05), 0 10px 28px rgba(28,25,21,0.06)",
      },
    },
  },
  plugins: [],
};
