/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Custom colors for consistent theming
        'lavender': '#f3f0ff',
        'lavender-dark': '#ede9fe',
        
        // Surface colors
        'surface': '#fcf8ff',
        'surface-dim': '#dad6ff',
        'surface-bright': '#fcf8ff',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f6f2ff',
        'surface-container': '#efebff',
        'surface-container-high': '#e9e5ff',
        'surface-container-highest': '#e3dfff',
        'surface-variant': '#e3dfff',
        'surface-tint': '#732ee4',
        'on-surface': '#181445',
        'on-surface-variant': '#4a4455',
        'inverse-surface': '#2d2a5b',
        'inverse-on-surface': '#f3eeff',
        'background': '#fcf8ff',
        'on-background': '#181445',
        
        // Primary colors
        'primary': '#630ed4',
        'primary-dark': '#430796',
        'primary-container': '#7c3aed',
        'on-primary': '#ffffff',
        'on-primary-container': '#ede0ff',
        'inverse-primary': '#d2bbff',
        'primary-fixed': '#eaddff',
        'primary-fixed-dim': '#d2bbff',
        'on-primary-fixed': '#25005a',
        'on-primary-fixed-variant': '#5a00c6',
        
        // Secondary colors
        'secondary': '#b4136d',
        'secondary-dark': '#8c0053',
        'secondary-container': '#fd56a7',
        'on-secondary': '#ffffff',
        'on-secondary-container': '#600037',
        'secondary-fixed': '#ffd9e4',
        'secondary-fixed-dim': '#ffb0cd',
        'on-secondary-fixed': '#3e0022',
        'on-secondary-fixed-variant': '#8c0053',
        
        // Tertiary colors
        'tertiary': '#005b3d',
        'tertiary-container': '#007650',
        'on-tertiary': '#ffffff',
        'on-tertiary-container': '#76ffc2',
        'tertiary-fixed': '#6ffbbe',
        'tertiary-fixed-dim': '#4edea3',
        'on-tertiary-fixed': '#002113',
        'on-tertiary-fixed-variant': '#005236',
        
        // Semantic colors
        'outline': '#7b7487',
        'outline-variant': '#ccc3d8',
        'error': '#ba1a1a',
        'error-container': '#ffdad6',
        'on-error': '#ffffff',
        'on-error-container': '#93000a',
        
        // Keep backward compatibility for existing components
        primary: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#630ed4',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
        },
        secondary: {
          50: '#fdf2f8',
          100: '#fce7f3',
          200: '#fbcfe8',
          300: '#f9a8d4',
          400: '#f472b6',
          500: '#ec4899',
          600: '#b4136d',
          700: '#be185d',
          800: '#9f1239',
          900: '#831843',
        },
      },
      fontFamily: {
        'rubik': ['Rubik', 'sans-serif'],
        'jakarta': ['Plus Jakarta Sans', 'sans-serif'],
      },
      fontSize: {
        'headline-xl': ['48px', { lineHeight: '56px', fontWeight: '800' }],
        'headline-xl-mobile': ['32px', { lineHeight: '40px', fontWeight: '800' }],
        'headline-lg': ['36px', { lineHeight: '44px', fontWeight: '700' }],
        'headline-lg-mobile': ['26px', { lineHeight: '32px', fontWeight: '700' }],
        'headline-md': ['24px', { lineHeight: '32px', fontWeight: '700' }],
        'headline-sm': ['20px', { lineHeight: '28px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '26px', fontWeight: '600' }],
        'body-md': ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'body-sm': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'label-lg': ['16px', { lineHeight: '20px', fontWeight: '700' }],
        'label-md': ['13px', { lineHeight: '16px', fontWeight: '700' }],
        'label-sm': ['11px', { lineHeight: '14px', fontWeight: '700' }],
      },
      spacing: {
        'unit-2xs': '0.25rem',
        'unit-xs': '0.5rem',
        'unit-sm': '0.75rem',
        'unit-md': '1rem',
        'unit-lg': '1.5rem',
        'unit-xl': '2rem',
        'unit-2xl': '3rem',
        'unit-3xl': '4rem',
        '70': '17.5rem', // 280px for QR code
      },
      borderRadius: {
        'DEFAULT': '0.5rem',
        'md': '0.75rem',
        'lg': '1rem',
        'xl': '1.5rem',
        '2xl': '2rem',
        '3xl': '2.5rem',
      },
      boxShadow: {
        '3d-sm': '0 4px 0 0',
        '3d-md': '0 6px 0 0',
        '3d-lg': '0 8px 0 0',
      },
      transitionTimingFunction: {
        'bouncy': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
}
