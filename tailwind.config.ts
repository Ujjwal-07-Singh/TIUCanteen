import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        tiu: {
          navy: "#0B1F3A",
          blue: "#163A6B",
          saffron: "#F59E0B",
          emerald: "#059669",
          surface: "#F8FAFC",
        },
      },
    },
  },
  plugins: [],
};

export default config;
