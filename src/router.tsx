import { createRouter } from "@tanstack/react-router";

import { routeTree } from "@/src/route-tree.gen";

export function getRouter() {
  let pendingSignInEmail: string | undefined;
  const router = createRouter({
    routeTree,
    context: {
      signIn: {
        getEmail: () => pendingSignInEmail,
        setEmail: (email) => {
          pendingSignInEmail = email;
        },
      },
    },
    scrollRestoration: true,
  });

  return router;
}
