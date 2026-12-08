import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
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

export default config;
