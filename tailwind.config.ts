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
        'roboto': ['Roboto', 'sans-serif'],
      },
      colors: {
        // Paleta actualizada - Fondo blanco con detalles de colores
        primary: {
          50: '#f0f9fc',
          100: '#d9f0f7',
          200: '#b7e4f0',
          300: '#85d1e6',
          400: '#4bb4d6',
          500: '#539ab2', // Azul principal para detalles
          600: '#457b94',
          700: '#3a6478',
          800: '#345364',
          900: '#2e4655',
        },
        dark: {
          50: '#f8f9fa',
          100: '#e9ecef',
          200: '#dee2e6',
          300: '#ced4da',
          400: '#6c757d',
          500: '#142434', // Color principal para texto
          600: '#0f1e2a',
          700: '#0a1720',
          800: '#051016',
          900: '#00090c',
        },
        accent: {
          50: '#fef4f0',
          100: '#fde6d9',
          200: '#fac9b3',
          300: '#f6a282',
          400: '#f07050',
          500: '#e2611c', // Naranja para detalles
          600: '#d34a16',
          700: '#b03715',
          800: '#8d2e17',
          900: '#722716',
        },
        brown: {
          50: '#f7f3f0',
          100: '#ede4dd',
          200: '#dbc9bb',
          300: '#c4a691',
          400: '#b0866a',
          500: '#ab5e24', // Marrón para detalles
          600: '#964f1e',
          700: '#7d3f1a',
          800: '#66321a',
          900: '#542a18',
        },
        // Colores adicionales para el diseño claro
        light: {
          50: '#ffffff',
          100: '#f8f9fa',
          200: '#f1f3f4',
          300: '#e8eaed',
          400: '#dadce0',
          500: '#bdc1c6',
        }
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'light-gradient': 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 50%, #f1f3f4 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
