// Motion helpers for client components (Web Animations API, no library).
// Durations and curves come from the tokens in app/globals.css (--duration-*, --ease-*), so CSS and JS
// animations share one system. With prefers-reduced-motion, play() only plays the `reduced` keyframes
// if given (an opacity fade, 160 ms), otherwise nothing: the element is simply in its final state.

export function reducedMotion() {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const toMs = (v) => (v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000);

// duration: a token name ("fast" | "base" | "slow") or a number of ms (only for timings
// that follow real time, like the rest timer ring). easing: "out" | "in-out" | "drawer" | "linear".
export function timing(duration = "base", easing = "out") {
  return {
    duration: typeof duration === "number" ? duration : toMs(token(`--duration-${duration}`)),
    easing: easing === "linear" ? "linear" : token(`--ease-${easing}`),
  };
}

// element.animate() with the tokens. Returns the Animation, or null when nothing was played.
// Animations only ever decorate: callers never wait for one before saving or navigating.
// reduced: opacity-only keyframes to play instead when the user asked for less motion.
export function play(el, keyframes, { duration = "base", easing = "out", reduced, ...options } = {}) {
  if (!el?.animate) return null;
  if (reducedMotion()) return reduced ? el.animate(reduced, { ...timing("fast", "out"), ...options, iterations: 1 }) : null;
  return el.animate(keyframes, { ...timing(duration, easing), ...options });
}
