/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Helvetica Neue', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Inter', 'Helvetica Neue', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['SF Mono', 'JetBrains Mono', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        void: '#000000',
        'deep-ink': '#000d10',
        'midnight-hull': '#0f0f1c',
        'charcoal-deck': '#151623',
        'clay-ember': '#bc7155',
        'electric-iris': '#8052ff',
        'saffron-spark': '#ffb829',
        'deep-verdant': '#15846e',
        'cool-ash': '#8e8e95',
        'ash-gray': '#9a9a9a',
        'silver-mist': '#bdbdbd',
        pebble: '#d5d3d4',
      },
    },
  },
  plugins: [],
}
