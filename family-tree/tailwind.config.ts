import type { Config } from "tailwindcss";

export default {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4f8',
          100: '#d9e2ec',
          200: '#bcccdc',
          300: '#9fb3c8',
          400: '#829ab1',
          500: '#627d98',
          600: '#486581',
          700: '#334e68',
          800: '#243b53',
          900: '#1a2b3f',
          950: '#102a43',
        },
        ivory: {
          50: '#fffff8',
          100: '#fffef0',
          200: '#fffbe0',
          300: '#fff8d1',
          400: '#fff4c2',
          500: '#fff0b3',
          600: '#f5e5a0',
          700: '#e8d68d',
          800: '#d4c27a',
          900: '#c0ae67',
        },
        gold: {
          50: '#fef9e7',
          100: '#fdf2d0',
          200: '#fbe5a1',
          300: '#f9d872',
          400: '#f7cb43',
          500: '#d4af37',
          600: '#b8982f',
          700: '#9c8127',
          800: '#806a1f',
          900: '#645317',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
