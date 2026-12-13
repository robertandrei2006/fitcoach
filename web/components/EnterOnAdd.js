"use client";

import { useEffect, useRef } from "react";
import { play } from "@/lib/motion";

// New items slide in: elements with data-enter that are added inside `ref` after it mounted rise 8 px
// and fade in (220 ms, ease-out). What is there on the first render does not animate, and neither does a
// batch of more than `max` items (another day, another page of data: that is not "something new").
// Works for lists filled by the server (router.refresh) and by client state alike.
export function useEnterOnAdd(ref, { max = 2 } = {}) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new MutationObserver((records) => {
      const added = [];
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches("[data-enter]")) added.push(n);
          else added.push(...n.querySelectorAll("[data-enter]"));
        }
      }
      if (!added.length || added.length > max) return;
      for (const el of added) {
        play(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], {
          duration: "base", easing: "out", reduced: [{ opacity: 0 }, { opacity: 1 }],
        });
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [ref, max]);
}

// The same, as a wrapper for server components (className "contents" keeps the parent's layout)
export default function EnterOnAdd({ className = "contents", children }) {
  const ref = useRef(null);
  useEnterOnAdd(ref);
  return <div ref={ref} className={className}>{children}</div>;
}
