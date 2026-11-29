import instagramIcon from "@/src/routes/2025/-components/event-links/instagram.svg";
import lumaIcon from "@/src/routes/2025/-components/event-links/luma.png";

const links = [
  {
    label: "Events on Luma calendar",
    href: "https://lu.ma/oneforthecity",
    icon: lumaIcon,
  },
  {
    label: "Follow on Instagram @oneforthecity",
    href: "https://www.instagram.com/oneforthecity/",
    icon: instagramIcon,
  },
];

export function EventLinks() {
  return (
    <div className="mx-auto mt-16 w-full max-w-96 space-y-6">
      {links.map(({ label, href, icon }) => (
        <a
          key={href}
          className="inline-flex w-full items-center gap-4 rounded-full bg-indigo-50 px-8 py-4 font-medium shadow-xs hover:bg-indigo-100"
          href={href}
        >
          <img className="size-6 shrink-0" src={icon} alt="" width={24} height={24} />
          <span className="text-center">{label}</span>
        </a>
      ))}
    </div>
  );
}
