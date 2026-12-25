import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useMatch,
  useMatches,
} from "@tanstack/react-router";

import "@/src/tailwind.css";
import { GoogleAnalytics } from "tanstack-router-ga4";

import { logoImagePath } from "@/src/components/blocks/logo";
import { NotFound } from "@/src/components/blocks/not-found/not-found";
import { VolumeSevenHeader } from "@/src/components/blocks/volume-seven-header";
import { Toaster } from "@/src/components/ui/sonner";

const meta = {
  title: "One for the City",
  description: "One for the City celebrates street dance culture and community in Edmonton, AB.",
  image: `https://oneforthecity.com${logoImagePath}`,
};

type RouterContext = {
  signIn: {
    getEmail: () => string | undefined;
    setEmail: (email: string | undefined) => void;
  };
};

export const Route = createRootRouteWithContext<RouterContext>()({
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
  const isCrewAuthPage = useMatch({ from: "/_manager-auth", shouldThrow: false });
  const isManagerPage = useMatch({ from: "/manager", shouldThrow: false });
  const isVolumeSevenPage = useMatches({
    select: (matches) => matches.some(({ routeId }) => routeId.startsWith("/2027/")),
  });
  const isStorePage = useMatch({ from: "/store", shouldThrow: false });
  const usesManrope = isVolumeSevenPage || isManagerPage || isCrewAuthPage || isStorePage;

  return (
    <html
      lang="en"
      className="h-full bg-white antialiased"
      data-font={usesManrope ? "manrope" : undefined}
    >
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-full">
        {!isCrewAuthPage && <GoogleAnalytics measurementId="G-GFNRPPPC84" />}
        <div className="flex w-full flex-col">
          {(isVolumeSevenPage || isManagerPage || isCrewAuthPage) && (
            <VolumeSevenHeader showCrewActions={!isCrewAuthPage} />
          )}
          <Outlet />
        </div>
        <Toaster />
        <Scripts />
      </body>
    </html>
  );
}
