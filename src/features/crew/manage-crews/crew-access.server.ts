import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from "better-auth/api";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { authRoles } from "@/src/lib/db/auth-schema";
import { crew } from "@/src/lib/db/schema";

type AuthRole = (typeof authRoles)[number];
const userRole = z.object({ role: z.enum(authRoles) });

export function auth(roles: readonly [AuthRole, ...AuthRole[]]) {
  return createAuthMiddleware(async (ctx) => {
    const session = await getAuthoritativeSessionFromCtx(ctx);
    if (!session) throw new APIError("UNAUTHORIZED");
    if (!session.user.emailVerified) {
      throw new APIError("FORBIDDEN", { message: "Verify your email to manage crews." });
    }

    const user = userRole.safeParse(session.user);
    if (!user.success || !roles.includes(user.data.role)) {
      throw new APIError("FORBIDDEN", { message: "You don’t have access to manage crews." });
    }

    return {
      crewManagerId: session.user.id,
      crewManager: { name: session.user.name, email: session.user.email },
    };
  });
}

export function crewScope(managerId: string) {
  return eq(crew.managerId, managerId);
}
