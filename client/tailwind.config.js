/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: 'rgb(var(--accent-rgb) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover-rgb) / <alpha-value>)',
          tint: 'rgb(var(--accent-tint-rgb) / <alpha-value>)',
          'tint-hover': 'rgb(var(--accent-tint-hover-rgb) / <alpha-value>)',
        },
        ios: {
          blue: 'rgb(var(--accent-rgb) / <alpha-value>)',
          blueTint: 'rgb(var(--accent-tint-rgb) / <alpha-value>)',
          ink: '#0B0B0F',
          text: '#1D1D1F',
          secondary: '#6E6E73',
          muted: '#86868B',
          canvas: '#F5F5F7',
          surface: '#FFFFFF',
          inset: '#EFEFF4',
          green: '#34C759',
          orange: '#FF9500',
          red: '#FF3B30',
        },
        brand: {
          logo: '#6C35F5',
        },
      },
      fontFamily: {
        sans: [
          '"Inter"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        display: [
          '"Inter"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        'apple-xs': '0 0 0 0.5px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
        'apple-card': '0 0 0 0.5px rgba(15, 23, 42, 0.06), 0 2px 8px rgba(15, 23, 42, 0.04)',
        'apple-elevated': '0 0 0 0.5px rgba(15, 23, 42, 0.07), 0 12px 32px rgba(15, 23, 42, 0.10)',
      },
    },
  },
  plugins: [],
};
