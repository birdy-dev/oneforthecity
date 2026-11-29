import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";

import "@/src/tailwind.css";
import { Toaster } from "sonner";
import { GoogleAnalytics } from "tanstack-router-ga4";

import { logoImagePath } from "@/src/components/blocks/logo";
import { NotFound } from "@/src/components/blocks/not-found/not-found";

const meta = {
  title: "One for the City",
  description: "One for the City celebrates street dance culture and community in Edmonton, AB.",
  image: `https://oneforthecity.com${logoImagePath}`,
};

export const Route = createRootRoute({
  head: () => ({
    links: [{ rel: "icon", href: "/favicon.ico" }],
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "title", content: meta.title },
      { name: "description", content: meta.description },
      {
        name: "keywords",
        content: "street dance, culture, community, Edmonton, AB",
      },
      { name: "robots", content: "index, follow" },
      { name: "language", content: "en" },
      { name: "og:type", content: "website" },
      { name: "og:title", content: meta.title },
      { name: "og:description", content: meta.description },
      {
        name: "og:image",
        content: meta.image,
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: meta.title },
      { name: "twitter:description", content: meta.description },
      {
        name: "twitter:image",
        content: meta.image,
      },
    ],
  }),
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return (
    <html lang="en" className="h-full bg-white antialiased">
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-full">
        <GoogleAnalytics measurementId="G-GFNRPPPC84" />
        <div className="flex w-full flex-col">
          <Outlet />
        </div>
        <Toaster richColors position="top-right" />
        <Scripts />
      </body>
    </html>
  );
}
