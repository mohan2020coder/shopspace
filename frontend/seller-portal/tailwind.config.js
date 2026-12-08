/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#2874f0",
          dark: "#1a5dc8",
        },
      },
    },
  },
  plugins: [],
};
