import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export function useAuthRequest() {
  const router = useRouter();
  const pending = useRef<(() => void) | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(
    () => () => {
      pending.current?.();
      pending.current = undefined;
    },
    [],
  );

  async function run(action: (isActive: () => boolean) => Promise<void>) {
    if (pending.current) return;

    const href = router.latestLocation.href;
    let active = true;
    const unsubscribe = router.subscribe("onBeforeNavigate", ({ toLocation }) => {
      if (toLocation.href !== href) active = false;
    });
    const cancel = () => {
      active = false;
      unsubscribe();
    };
    pending.current = cancel;
    setBusy(true);

    try {
      await action(() => active && router.latestLocation.href === href);
    } finally {
      cancel();
      if (pending.current === cancel) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }

  return { busy, run };
}
