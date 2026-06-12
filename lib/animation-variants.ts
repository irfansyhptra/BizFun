import type { Transition, Variants } from "framer-motion";

// ─── Easing Curves ──────────────────────────────────────────────────────────
// Explicit cubic-bezier control points shared across all animation variants.

export type CubicBezier = [number, number, number, number];

export const easing = {
  /** Material standard — balanced acceleration and deceleration. */
  standard: [0.4, 0, 0.2, 1] as CubicBezier,
  /** Decelerated — fast start, gentle finish (entrance). */
  out: [0, 0, 0.2, 1] as CubicBezier,
  /** Accelerated — gentle start, fast finish (exit). */
  in: [0.4, 0, 1, 1] as CubicBezier,
  /** Smooth symmetric ease-in-out. */
  inOut: [0.65, 0, 0.35, 1] as CubicBezier,
  /** Emphasized — pronounced deceleration for hero/page motion. */
  emphasized: [0.2, 0, 0, 1] as CubicBezier,
} as const;

// ─── Durations (seconds) ────────────────────────────────────────────────────
// All durations are kept within the 0.3s–2.0s range.

export const duration = {
  fast: 0.3,
  normal: 0.5,
  slow: 0.8,
  slower: 1.2,
  slowest: 2.0,
} as const;

// ─── Spring Physics ─────────────────────────────────────────────────────────
// Stiffness constrained to 200–400, damping constrained to 15–30.

export const spring = {
  /** Soft settle with minimal overshoot. */
  gentle: { type: "spring", stiffness: 200, damping: 28 } satisfies Transition,
  /** Default interactive feel. */
  snappy: { type: "spring", stiffness: 300, damping: 24 } satisfies Transition,
  /** Lively overshoot for playful elements. */
  bouncy: { type: "spring", stiffness: 400, damping: 17 } satisfies Transition,
} as const;

// ─── Variants ───────────────────────────────────────────────────────────────

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.normal, ease: easing.out },
  },
};

export const slideUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.normal, ease: easing.out },
  },
};

export const slideDown: Variants = {
  hidden: { opacity: 0, y: -24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.normal, ease: easing.out },
  },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: spring.snappy,
  },
};

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.slow, ease: easing.emphasized },
  },
  exit: {
    opacity: 0,
    y: -12,
    transition: { duration: duration.fast, ease: easing.in },
  },
};

export const hoverScale: Variants = {
  rest: { scale: 1 },
  hover: { scale: 1.05, transition: spring.snappy },
  tap: { scale: 0.97, transition: spring.snappy },
};
