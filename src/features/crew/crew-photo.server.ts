import { and, eq, exists, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";

import {
  getPhotoBucket,
  photoKey,
  PhotoInputError,
  preparePhoto,
  readPhoto,
} from "@/src/features/crew/photo-storage.server";
import { hasAdminAccess } from "@/src/lib/auth/admin-auth.server";
import { getCrewAuth } from "@/src/lib/auth/auth.server";
import { rateLimit } from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import type { Db } from "@/src/lib/db/db.server";
import { idInput } from "@/src/lib/db/id";
import { crew, crewMember, pendingPhotoDeletion } from "@/src/lib/db/schema";

const photoParams = z.object({ crewId: idInput, memberId: idInput.optional() });
type PhotoParams = z.infer<typeof photoParams>;
const privateHeaders = { "Cache-Control": "private, no-store" };

function errorResponse(message: string, status: number) {
  return Response.json({ message }, { status, headers: privateHeaders });
}

function missingPhoto() {
  return errorResponse("Photo not found.", 404);
}

async function managerId(request: Request) {
  const session = await getCrewAuth().api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  });
  return session?.user.emailVerified && session.user.role === "crew_manager"
    ? session.user.id
    : null;
}

async function allowUpload(db: Db, key: string, limit: number, windowMs: number) {
  // Reuse one counter per manager across crews, including failed transformations.
  const now = Date.now();
  const expired = lt(rateLimit.lastRequest, now - windowMs);
  const [attempt] = await db
    .insert(rateLimit)
    .values({ key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimit.count}+1 END`,
        lastRequest: sql`CASE WHEN ${expired} THEN ${now} ELSE ${rateLimit.lastRequest} END`,
      },
      setWhere: or(expired, lt(rateLimit.count, limit)),
    })
    .returning({ count: rateLimit.count });
  return Boolean(attempt);
}

async function servePhoto(db: Db, request: Request, { crewId, memberId }: PhotoParams) {
  const [slot] = await db
    .select({
      manager: crew.managerId,
      status: crew.status,
      updated: memberId ? crewMember.photoUpdatedAt : crew.photoUpdatedAt,
    })
    .from(crew)
    .leftJoin(crewMember, and(eq(crewMember.crewId, crew.id), eq(crewMember.id, memberId ?? "")))
    .where(eq(crew.id, crewId));
  if (!slot?.updated) return missingPhoto();
  const full = new URL(request.url).searchParams.get("size") === "full";
  const isPublic = !memberId && !full && slot.status === "submitted";
  if (!isPublic && !hasAdminAccess() && (await managerId(request)) !== slot.manager)
    return missingPhoto();

  const headers = isPublic
    ? { "Cache-Control": "public, no-cache, must-revalidate", ETag: `"${slot.updated}"` }
    : privateHeaders;
  if ("ETag" in headers && headers.ETag === request.headers.get("if-none-match"))
    return new Response(null, { status: 304, headers });
  const photo = await readPhoto(
    photoKey(crewId, memberId),
    full ? undefined : memberId ? 128 : 800,
  );
  if (!photo) return missingPhoto();
  return new Response(photo, {
    headers: { ...headers, "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" },
  });
}

async function changePhoto(db: Db, request: Request, { crewId, memberId }: PhotoParams) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return errorResponse("Invalid request origin.", 403);
  const manager = await managerId(request);
  if (!manager) return errorResponse("Sign in again to manage photos.", 401);
  const owner = and(eq(crew.id, crewId), eq(crew.managerId, manager));
  const table = memberId ? crewMember : crew;
  const target = memberId
    ? and(eq(crewMember.id, memberId), eq(crewMember.crewId, crewId))
    : eq(crew.id, crewId);
  const scope = memberId
    ? and(target, exists(db.select({ id: crew.id }).from(crew).where(owner)))
    : owner;
  const [slot] = await db.select({ id: table.id }).from(table).where(scope);
  if (!slot) return missingPhoto();
  let photo: ArrayBuffer | null = null;
  if (request.method === "PUT") {
    if (!(await allowUpload(db, `crew-photo:${manager}`, 10, 60_000)))
      return errorResponse("Too many uploads. Try again in a minute.", 429);
    if (!(await allowUpload(db, `crew-photo-day:${manager}`, 100, 86_400_000)))
      return errorResponse("Daily photo upload limit reached. Try again tomorrow.", 429);
    photo = await preparePhoto(request);
  }

  // Serialize changes to one object, allowing recovery if a Worker is interrupted.
  const now = Date.now();
  const lease = now + 60_000;
  const [locked] = await db
    .update(table)
    .set({ photoLockUntil: lease })
    .where(and(scope, or(isNull(table.photoLockUntil), lt(table.photoLockUntil, now))))
    .returning({ previous: table.photoUpdatedAt });
  if (!locked) return errorResponse("This photo is being updated. Please try again.", 409);
  const lock = and(target, eq(table.photoLockUntil, lease));
  const key = photoKey(crewId, memberId);
  const photoUpdatedAt = photo ? Math.max(now, (locked.previous ?? 0) + 1) : null;
  try {
    const bucket = getPhotoBucket();
    if (photo) await bucket.put(key, photo, { httpMetadata: { contentType: "image/webp" } });
    else await bucket.delete(key);
    // Retry only the guarded D1 write. Replaying the R2 operation could
    // overwrite a newer photo if the first commit succeeded but lost its reply.
    const commit = async () =>
      db
        .update(table)
        .set({ photoUpdatedAt, photoLockUntil: null })
        .where(lock)
        .returning({ id: table.id });
    const [updated] = await commit().catch(commit);
    if (!updated) {
      // A concurrent deletion could have already processed its cleanup trigger.
      const [remaining] = await db
        .select({ updated: table.photoUpdatedAt })
        .from(table)
        .where(target);
      if (remaining?.updated === photoUpdatedAt)
        return Response.json({ photoUpdatedAt }, { headers: privateHeaders });
      if (!remaining && photo) {
        try {
          await bucket.delete(key);
        } catch {
          await db.insert(pendingPhotoDeletion).values({ crewId, memberId });
        }
      }
      return missingPhoto();
    }
    return Response.json({ photoUpdatedAt }, { headers: privateHeaders });
  } catch (error) {
    await db.update(table).set({ photoLockUntil: null }).where(lock);
    throw error;
  }
}

export async function handleCrewPhoto({
  request,
  params,
}: {
  request: Request;
  params: PhotoParams;
}) {
  const result = photoParams.safeParse(params);
  if (!result.success) return missingPhoto();
  if (!["GET", "PUT", "DELETE"].includes(request.method))
    return errorResponse("Unsupported method.", 405);
  try {
    const db = getDb();
    return request.method === "GET"
      ? await servePhoto(db, request, result.data)
      : await changePhoto(db, request, result.data);
  } catch (error) {
    if (error instanceof PhotoInputError) return errorResponse(error.message, error.status);
    console.error("Could not process crew photo", error);
    return errorResponse("Unable to process this photo right now. Please try again.", 503);
  }
}
