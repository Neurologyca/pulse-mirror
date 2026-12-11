/** @type {import('tailwindcss').Config} */

// ─────────────────────────────────────────────────────────────────────────────
// DESIGN TOKENS — edit here to change the entire front-end
// ─────────────────────────────────────────────────────────────────────────────
const TOKENS = {
  // ── Colors ──────────────────────────────────────────────────────────────────
  colors: {
    // Action / CTA — navy blue (brand blue of Pulse)
    action: "#222A76",
    actionHover: "#2E38A0",
    actionActive: "#1E256B",
    actionSubtle: "rgba(34, 42, 118, 0.12)",

    // Secondary button states
    secondaryHover: "#E8EAF6",
    secondaryActive: "#D4D7EE",

    // Brand blue: same navy as `action` (wordmark, greeting, accents)
    brandBlue: "#222A76", // text/fill on light surfaces
    brandBlueOnDark: "#8EA2FF", // text/fill on dark surfaces
    brandBlueSelection: "rgba(34, 42, 118, 0.18)", // ::selection highlight

    // Brand greens (scene palette + pop)
    green: "#39B54A", // bright / pop green
    greenLight: "#DAFAC1", // pastel green

    // Brand accents
    lilac: "#E0C7EF", // scene lilac (bullet circles etc.)
    skyBlue: "#ACE4FE", // scene sky blue
    pastelPurple: "#EFDCFA",
    pastelOrange: "#FBC8A8",

    // Backgrounds
    bg: "#FDFDF9", // cream white
    bgSubtle: "#F4F6FB", // very light grey-blue

    // Surfaces
    surface: "#FFFFFF",

    // Text
    textPrimary: "#0F172B", // near-black
    textSecondary: "#575757", // dark grey
    textMuted: "#898989", // mid grey
    textPurple: "#67079F",
    textBrown: "#894B00",
    textGreen: "#008236",

    // Border / dividers
    border: "#DAE1ED",

    // Nav active state
    navActive: "#E8EAF6", // light brand blue (was green #D4E8CC)
    navBorder: "#222A76", // brand navy (was green #7A9B6B)

    // Semantic status
    error: "#DC3545",
    success: "#22C55E",
    warning: "#E88050",
    info: "#254FAD",
  },

  // ── Border radius ────────────────────────────────────────────────────────────
  radius: {
    pill: "3.25rem", // round buttons
    modal: "1rem", // cards, modals
    card: "1rem",
    input: "0.75rem",
    sm: "0.5rem",
  },

  // ── Font-size scale ──────────────────────────────────────────────────────────
  // Format: [size, { lineHeight }]
  // Pair mobile (*-sm) + desktop variants — both become Tailwind classes AND CSS vars
  fontSize: {
    xs: ["0.75rem", { lineHeight: "1rem" }], // 12 px — labels, captions
    sm: ["0.875rem", { lineHeight: "1.3rem" }], // 14 px — secondary text
    base: ["1rem", { lineHeight: "1.6rem" }], // 16 px — body
    lg: ["1.125rem", { lineHeight: "1.75rem" }], // 18 px — large body
    xl: ["1.25rem", { lineHeight: "2rem" }], // 20 px — sub-headings
    "2xl": ["1.5rem", { lineHeight: "2rem" }], // 24 px — section titles
    "3xl": ["2.25rem", { lineHeight: "2.75rem" }], // 36 px — page titles
    hero: ["4rem", { lineHeight: "1.05" }], // 64 px — landing hero desktop
    "hero-sm": ["1.75rem", { lineHeight: "1.05" }], // 28 px — landing hero mobile
  },

  // ── Button sizes (desktop + mobile) ──────────────────────────────────────────
  // Both sets become CSS vars: --button-px, --button-py, --button-font-size
  //                          + --button-px-mobile, --button-py-mobile, --button-font-size-mobile
  button: {
    px: "1.5rem", // desktop — horizontal padding (≈ px-6)
    py: "0.625rem", // desktop — vertical padding   (≈ py-2.5)
    fontSize: "0.875rem", // desktop — 14 px
    pxMobile: "1.125rem", // mobile  — horizontal padding (≈ px-4.5)
    pyMobile: "0.5rem", // mobile  — vertical padding   (≈ py-2)
    fontSizeMobile: "0.8125rem", // mobile  — 13 px
  },
};
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "./node_modules/@neurologyca/eyetracker-npm/dist/**/*.js",
  ],
  theme: {
    extend: {
      // ─── Colors ─────────────────────────────────────────────────────────────
      colors: {
        // Semantic aliases used throughout components (pulse-* prefix)
        "pulse-primary": TOKENS.colors.action,
        "pulse-accent": TOKENS.colors.actionHover,
        "pulse-primary-active": TOKENS.colors.actionActive,

        "pulse-secondary-hover": TOKENS.colors.secondaryHover,
        "pulse-secondary-active": TOKENS.colors.secondaryActive,

        "pulse-white": TOKENS.colors.bg,
        "pulse-black": TOKENS.colors.textPrimary,
        "pulse-grey": TOKENS.colors.textMuted,
        "pulse-dark-grey": TOKENS.colors.textSecondary,
        "pulse-divider": TOKENS.colors.border,

        "pulse-bg": TOKENS.colors.bg,
        "pulse-bg2": TOKENS.colors.bgSubtle,

        "pulse-error": TOKENS.colors.error,
        "pulse-positive": TOKENS.colors.success,
        "pulse-negative": TOKENS.colors.warning,
        "pulse-blue": TOKENS.colors.info,

        // Resolves through the CSS variable so dark mode swaps to #8EA2FF.
        "pulse-brand-blue": "var(--color-brand-blue)",

        "pulse-nav-active": TOKENS.colors.navActive,
        "pulse-nav-border": TOKENS.colors.navBorder,

        "pulse-pop-green": TOKENS.colors.green,
        "pulse-pastel-green": TOKENS.colors.greenLight,
        "pulse-pastel-purple": TOKENS.colors.pastelPurple,
        "pulse-pastel-orange": TOKENS.colors.pastelOrange,
        "pulse-pastel-blue": TOKENS.colors.skyBlue,

        "pulse-scene-green": TOKENS.colors.green,
        "pulse-scene-light-green": TOKENS.colors.greenLight,
        "pulse-scene-lilac": TOKENS.colors.lilac,
        "pulse-scene-blue": TOKENS.colors.skyBlue,

        "pulse-text-purple": TOKENS.colors.textPurple,
        "pulse-text-brown": TOKENS.colors.textBrown,
        "pulse-text-green": TOKENS.colors.textGreen,

        primary: TOKENS.colors.action,
      },

      // ─── Font family ─────────────────────────────────────────────────────────
      fontFamily: {
        sans: ["Figtree", "ui-sans-serif", "system-ui", "sans-serif"],
      },

      // ─── Font sizes ──────────────────────────────────────────────────────────
      fontSize: TOKENS.fontSize,

      // ─── Box shadows ─────────────────────────────────────────────────────────
      boxShadow: {
        card: "0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)",
        "card-hover": "0 4px 12px rgba(0, 0, 0, 0.06)",
        modal: "0 24px 48px rgba(0, 0, 0, 0.24)",
      },

      // ─── Border radius ───────────────────────────────────────────────────────
      borderRadius: {
        card: TOKENS.radius.card,
        btn: TOKENS.radius.pill,
        input: TOKENS.radius.input,
        modal: TOKENS.radius.modal,
        sm: TOKENS.radius.sm,
      },

      // ─── Animations ─────────────────────────────────────────────────────────
      keyframes: {
        bubbleIn: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%':       { opacity: '0.35' },
        },
        pulseSlow: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%':       { opacity: '0.15', transform: 'scale(1.18)' },
        },
        typingDot: {
          '0%, 60%, 100%': { opacity: '0.35', transform: 'translateY(0)' },
          '30%':           { opacity: '1',    transform: 'translateY(-3px)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '15%, 55%': { transform: 'translateX(-6px)' },
          '35%, 75%': { transform: 'translateX(6px)' },
        },
      },
      animation: {
        'shake':     'shake 0.45s ease-in-out 2',
        'typing-dot': 'typingDot 1.2s ease-in-out infinite',        'bubble-in': 'bubbleIn 0.22s ease-out both',
        'blink':     'blink 0.9s ease-in-out infinite',
        'pulse-slow': 'pulseSlow 2.4s ease-in-out infinite',
      },


      // ─── Max width ───────────────────────────────────────────────────────────
      maxWidth: {
        content: "1200px",
        sidebar: "260px",
      },
    },
  },

  plugins: [
    // Auto-generate CSS custom properties from TOKENS so any CSS file
    // (e.g. index.css component classes) can reference --color-*, --radius-*, --font-size-*
    function ({ addBase }) {
      const vars = {};

      // Colors → --color-<kebab>
      Object.entries(TOKENS.colors).forEach(([key, val]) => {
        const cssKey = key.replace(/([A-Z])/g, "-$1").toLowerCase();
        vars[`--color-${cssKey}`] = val;
      });

      // Radius → --radius-<key>
      Object.entries(TOKENS.radius).forEach(([key, val]) => {
        vars[`--radius-${key}`] = val;
      });

      // Font sizes → --font-size-<key>
      Object.entries(TOKENS.fontSize).forEach(([key, val]) => {
        const size = Array.isArray(val) ? val[0] : val;
        vars[`--font-size-${key}`] = size;
      });

      // Button sizes → --button-<kebab>
      Object.entries(TOKENS.button).forEach(([key, val]) => {
        const cssKey = key.replace(/([A-Z])/g, "-$1").toLowerCase();
        vars[`--button-${cssKey}`] = val;
      });

      addBase({ ":root": vars });
    },
  ],
};
