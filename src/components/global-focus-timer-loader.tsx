"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type TimerComponent = typeof import("@/components/global-focus-timer").GlobalFocusTimer;

export function GlobalFocusTimerLoader() {
  const pathname = usePathname();
  const [Timer, setTimer] = useState<TimerComponent | null>(null);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/signup") return;
    let active = true;
    let timeoutId: number | undefined;
    let idleId: number | undefined;

    const load = () => {
      void import("@/components/global-focus-timer").then(module => {
        if (active) setTimer(() => module.GlobalFocusTimer);
      });
    };

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(load, { timeout: 1800 });
    } else {
      timeoutId = window.setTimeout(load, 900);
    }

    return () => {
      active = false;
      if (idleId !== undefined && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [pathname]);

  return Timer ? <Timer /> : null;
}
