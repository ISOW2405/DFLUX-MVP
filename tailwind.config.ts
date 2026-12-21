import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        dflux: {
          primary: '#047857',
          bg: '#F6FAF8',
          accent: '#0284C7',
        },
      },
    },
  },
  plugins: [],
};

export default config;
