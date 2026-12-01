import { createFileRoute } from "@tanstack/react-router";

import { Button } from "@/src/components/ui/button";
import { Label } from "@/src/components/ui/label";
import { TextInput } from "@/src/components/ui/text-input";
import { createAdminAuthCookieHeader } from "@/src/lib/auth/admin-auth.server";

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

        const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
        if (!username || !password) {
          return new Response("Admin credentials are not configured.", { status: 500 });
        }

        const data = await request.formData();
        if (data.get("username") !== username || data.get("password") !== password) {
          return new Response(null, {
            status: 303,
            headers: {
              Location: "/admin/sign-in?invalid=true",
              "Cache-Control": "private, no-store",
            },
          });
        }

        return new Response(null, {
          status: 303,
          headers: {
            Location: "/admin/crews",
            "Set-Cookie": createAdminAuthCookieHeader(
              username,
              password,
              url.protocol === "https:",
            ),
            "Cache-Control": "private, no-store",
          },
        });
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
