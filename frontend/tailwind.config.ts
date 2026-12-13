import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#193321",
        forest: "#1e4b2d",
        sage: "#e5edda",
        ivory: "#faf7ee",
        amber: "#e8ad3e",
      },
      fontFamily: {
        heading: ["Fraunces", "Georgia", "serif"],
        body: ["DM Sans", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
