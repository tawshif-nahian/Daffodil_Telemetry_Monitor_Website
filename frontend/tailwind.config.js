/**
 * What it does: Maps Tailwind theme utility names to CSS variables defined in `frontend/src/index.css`.
 * Who uses it: Referenced by developers and Tailwind tooling to inspect theme color/font tokens.
 * What it talks to: Reads CSS variables defined in `frontend/src/index.css`.
 */

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)",
        surface: "var(--color-surface)",
        "text-primary": "var(--color-text-primary)",
        "text-secondary": "var(--color-text-secondary)",
        border: "var(--color-border)",
        accent: "var(--color-accent)",
        "accent-hover": "var(--color-accent-hover)",
        white: "var(--color-white)",
        "device-1": "var(--color-device-1)",
        "device-2": "var(--color-device-2)",
        "status-online": "var(--color-status-online)",
        "status-warning": "var(--color-status-warning)",
        "status-offline": "var(--color-status-offline)",
      },
      fontFamily: {
        heading: ["Manrope", "sans-serif"],
        sans: ["Inter", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
    },
  },
};
