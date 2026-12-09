/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./www/**/*.html",
    "./www/js/**/*.js"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "Menlo", "monospace"]
      }
    }
  },
  plugins: []
};
