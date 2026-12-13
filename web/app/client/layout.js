import { requirePageUser } from "@/lib/auth";
import { unreadTotal } from "@/lib/chat";
import { PillNavBottom } from "@/components/nav";

const TABS = [
  { href: "/client", label: "Today", icon: "home", exact: true },
  { href: "/client/diary", label: "Diary", icon: "diary" },
  { href: "/client/workouts", label: "Workouts", icon: "dumbbell" },
  { href: "/client/progress", label: "Progress", icon: "progress" },
  { href: "/client/chat", label: "Chat", icon: "chat" },
  { href: "/client/discover", label: "Coaches", icon: "search" },
];

// Detail screens have their own round back button and bottom bar instead of the tab bar
const HIDE_NAV_ON = ["^/client/workouts/(\\d+|new)$"];

// Mobile-first layout for the client: no top bar (each page has its own title, the
// avatar on Today opens the profile), floating pill tab bar at the bottom.
export default async function ClientLayout({ children }) {
  const user = await requirePageUser(["client"]);
  const unread = await unreadTotal(user);
  const tabs = TABS.map((t) => (t.href === "/client/chat" ? { ...t, badge: unread } : t));
  return (
    <div className="mx-auto min-h-[calc(100dvh-var(--fc-bottom-bar,0px))] max-w-lg pb-10">
      <a href="#main" className="skip-link">Skip to content</a>
      <main id="main" tabIndex={-1} className="px-4 pt-7 outline-none min-[380px]:px-6">{children}</main>
      <PillNavBottom items={tabs} hideOn={HIDE_NAV_ON} />
    </div>
  );
}
