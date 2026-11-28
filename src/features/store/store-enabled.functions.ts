import { createServerFn } from "@tanstack/react-start";

import { isStoreEnabled } from "@/src/features/store/store-config";

export const getStoreEnabled = createServerFn({ method: "GET" }).handler(async () => {
  return {
    isStoreEnabled: isStoreEnabled(),
  };
});
