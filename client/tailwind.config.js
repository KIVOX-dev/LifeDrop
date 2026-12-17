/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1280px' } },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--border))',
        ring: 'hsl(var(--primary))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))', dark: '#A00808', bright: '#FF3D5A' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--foreground))' },
        success: { DEFAULT: '#15803D', soft: '#DCFCE7' },
        warning: { DEFAULT: '#B45309', soft: '#FEF3C7' },
        destructive: { DEFAULT: '#B91C1C', soft: '#FEE2E2' },
        ink: { DEFAULT: '#0F172A', soft: '#1E293B' },
        cream: '#FFFFFF',
        wine: '#5A0506',
      },
      borderRadius: { sm: '8px', md: '10px', lg: '12px', xl: '16px', '2xl': '20px', '3xl': '28px' },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -16px rgba(163,19,43,.18)',
        float: '0 30px 60px -30px rgba(163,19,43,.45)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { 'fade-up': 'fade-up .4s ease-out both' },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', '"Noto Sans Tamil"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        head: ['Oswald', '"Noto Sans Tamil"', '"Arial Narrow"', 'sans-serif'],
        display: ['"Schibsted Grotesk"', '"Noto Sans Tamil"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      transitionTimingFunction: { fluid: 'cubic-bezier(0.32,0.72,0,1)' },
    },
  },
  plugins: [],
};
