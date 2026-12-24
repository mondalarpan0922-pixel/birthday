/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Cinzel"', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        script: ['"Great Vibes"', 'cursive'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        gold: {
          100: '#FFF5D6',
          200: '#FFE4A3',
          300: '#F5C76A',
          400: '#D9A13B',
          500: '#B87E22',
        },
        midnight: '#030306',
      },
    },
  },
  plugins: [],
};
