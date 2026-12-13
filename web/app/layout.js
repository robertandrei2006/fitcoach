import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { THEME_COLOR } from "@/lib/theme";

// Fonts are downloaded at build time and served by the app itself (no request to Google from the browser).
// They are exposed as CSS variables, used by --font-sans / --font-display in globals.css.
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-fraunces", display: "swap" });
const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope", display: "swap" });

export const metadata = {
  title: { default: "FitCoach", template: "%s · FitCoach" },
  description: "Fitness coaching platform: trainers, workouts, calorie tracking and progress.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "FitCoach", statusBarStyle: "default" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // lets the page use the whole iPhone screen; the bottom bars add env(safe-area-inset-bottom) themselves
  viewportFit: "cover",
};

// Runs before the page is painted, so a dark-theme user never sees a white flash. It also creates the
// browser bar color tag (<meta name="theme-color">) and sets it to the theme in use: the chosen one, or the
// OS one for "Auto". The tag is made here and not rendered by React (viewport.themeColor or a <meta> in
// <head>): Next.js re-adds its own tags on navigation and React adds a second copy while hydrating, so
// the bar would fall back to the OS colors. ThemeToggle updates it (applyTheme).
// Only the storage read is in try/catch: when storage is blocked it throws, and the page must still get
// the "Auto" theme and the meta tag.
const THEME_SCRIPT = `var t="system";try{t=localStorage.getItem("fc-theme")||"system"}catch(e){}
try{var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
if(d)document.documentElement.classList.add("dark");
var m=document.createElement("meta");m.id="theme-color";m.name="theme-color";
m.content=d?"${THEME_COLOR.dark}":"${THEME_COLOR.light}";document.head.appendChild(m)}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the theme script may add the "dark" class before React loads
    <html lang="en" className={`${fraunces.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
