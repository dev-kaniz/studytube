"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type TimerComponent = typeof import("@/components/global-focus-timer").GlobalFocusTimer;
type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function GlobalFocusTimerLoader() {
  const pathname = usePathname();
  const [Timer, setTimer] = useState<TimerComponent | null>(null);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/signup") return;
    let active = true;
    let timeoutId: number | undefined;
    let idleId: number | undefined;
    const idleWindow = window as IdleWindow;

    const load = () => {
      void import("@/components/global-focus-timer").then(module => {
        if (active) setTimer(() => module.GlobalFocusTimer);
      });
    };

    if (typeof idleWindow.requestIdleCallback === "function") {
      idleId = idleWindow.requestIdleCallback(load, { timeout: 1800 });
    } else {
      timeoutId = window.setTimeout(load, 900);
    }

    return () => {
      active = false;
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [pathname]);

  return Timer ? <Timer /> : null;
}
