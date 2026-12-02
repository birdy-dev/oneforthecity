import { createFileRoute } from "@tanstack/react-router";

import { Button } from "@/src/components/ui/button";
import { Label } from "@/src/components/ui/label";
import { TextInput } from "@/src/components/ui/text-input";
import { handleAdminSignIn } from "@/src/lib/auth/admin-auth.server";

export const Route = createFileRoute("/admin_/sign-in")({
  validateSearch: (search) => ({ invalid: search.invalid === true || undefined }),
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        if (request.headers.get("origin") !== url.origin) {
          return new Response(null, { status: 403 });
        }

        const data = await request.formData();
        const username = data.get("username");
        const password = data.get("password");
        if (typeof username !== "string" || typeof password !== "string") {
          return new Response(null, { status: 400 });
        }

        const signIn = await handleAdminSignIn(request, username, password);
        const headers = new Headers({ "Cache-Control": "private, no-store" });
        if (signIn.status === 429 || signIn.status >= 500) {
          const retryAfter = signIn.headers.get("retry-after");
          if (retryAfter) headers.set("Retry-After", retryAfter);
          return new Response(
            signIn.status === 429
              ? "Too many attempts. Try again shortly."
              : "Admin sign-in is unavailable.",
            { status: signIn.status, headers },
          );
        }

        headers.set("Location", signIn.ok ? "/admin/crews" : "/admin/sign-in?invalid=true");
        for (const cookie of signIn.headers.getSetCookie()) {
          headers.append("Set-Cookie", cookie);
        }
        return new Response(null, { status: 303, headers });
      },
    },
  },
  component: AdminSignInPage,
});

function AdminSignInPage() {
  const { invalid } = Route.useSearch();

  return (
    <main className="grid min-h-dvh place-items-center bg-stone-50 p-4">
      <section className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight text-stone-950">Admin sign-in</h1>
        <form action="/admin/sign-in" method="post" className="mt-5 space-y-4">
          {invalid && (
            <p role="alert" className="text-sm text-red-700">
              The username or password is incorrect.
            </p>
          )}
          <div className="space-y-1">
            <Label htmlFor="admin-username">Username</Label>
            <TextInput id="admin-username" name="username" autoComplete="username" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-password">Password</Label>
            <TextInput
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}
