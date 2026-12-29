import type { Job } from "@mk/contracts/catalog";
import { useEffect, useState } from "react";

export function closed(live: Job["live"], now = Date.now()) {
  return Boolean(live?.expired || (live?.closesAt && !(now < Date.parse(live.closesAt))));
}

// A detail page may stay open across the cutoff without another API read.
export function useListingClosed(live: Job["live"]) {
  const [, refresh] = useState(0);
  const end = live?.closesAt;
  useEffect(() => {
    if (!end) return;
    const deadline = Date.parse(end);
    let timer: number;
    function tick() {
      const delay = deadline - Date.now();
      if (delay > 0) timer = window.setTimeout(tick, Math.min(delay, 2147483647));
      else refresh((n) => n + 1);
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [end]);
  return closed(live);
}
