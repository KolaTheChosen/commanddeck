/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#06080E',
        surface: '#0D121C',
        panel: 'rgba(16, 23, 36, 0.72)',
        hairline: 'rgba(140, 180, 220, 0.12)',
        signal: '#3DE2FF',
        nominal: '#A6FF6B',
        warm: '#FFB84D',
        critical: '#FF5C7A',
        muted: '#73849C',
        ink: '#E6F1FF',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Segoe UI', 'system-ui', 'sans-serif'],
        body: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
