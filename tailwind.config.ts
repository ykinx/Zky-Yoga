import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ["'Plus Jakarta Sans'", "ui-sans-serif", "sans-serif"],
        auth: ["'Plus Jakarta Sans'", "ui-sans-serif", "sans-serif"],
        display: ["'Cormorant Garamond'", "Georgia", "serif"],
      },
      borderRadius: {
        xl: "0.625rem",
        "2xl": "0.75rem",
        "3xl": "0.875rem",
      },
      colors: {
        // PranaFlow Yoga – Warm Earth Palette
        prana: {
          offwhite:  "#F4EFEA", // Off-White / Krem Sangat Terang
          peach:     "#EADCD1", // Soft Peach / Beige
          sand:      "#E6D3C3", // Warm Sand / Tan
          cream:     "#F2E7DE", // Light Cream
          brown:     "#745840", // Readable secondary text
          earth:     "#6C452C", // Dark Earth Brown
          espresso:  "#462E1F", // Deep Espresso
          teal:      "#4D696A", // Muted Teal / Sage Blue
          gold:      "#D7AF72", // Soft Gold / Ochre
        },
      },
    },
  },
  plugins: [],
};

export default config;
