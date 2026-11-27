/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1746A2",
          50: "#EEF3FD",
          100: "#D7E3FA",
          200: "#AFC7F6",
          300: "#86AAF1",
          400: "#4D82EB",
          500: "#1746A2",
          600: "#133B8A",
          700: "#0F2F6E",
          800: "#0A204C",
          900: "#06132D",
        },
        secondary: {
          DEFAULT: "#FF8A24",
          50: "#FFF6ED",
          100: "#FFE8D1",
          200: "#FFD0A4",
          300: "#FFB572",
          400: "#FF9C45",
          500: "#FF8A24",
          600: "#E6730F",
          700: "#B85805",
          800: "#8C4100",
          900: "#5E2B00",
        },
        charcoal: {
          DEFAULT: "#182230",
          50: "#F8F9FA",
          100: "#F0F2F5",
          200: "#E1E5EA",
          300: "#CAD1D9",
          400: "#8E9AA8",
          500: "#5D6A7A",
          600: "#3E4957",
          700: "#2B3542",
          800: "#182230",
          900: "#0E141D",
        },
      },
    },
  },
  plugins: [],
};
