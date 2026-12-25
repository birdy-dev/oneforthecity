import type { AdminCrew, AdminCrewMember } from "@/src/routes/admin/crews/-components/admin-crew";

// Sample crews for building the admin UI before the admin backend lands.
const sampleCrews: Omit<AdminCrew, "preview">[] = [
  {
    slug: "preview-concrete-kings",
    name: "Concrete Kings",
    city: "Toronto",
    country: "Canada",
    status: "submitted",
    categories: ["breaking"],
    managerName: "Jordan Mensah",
    managerEmail: "jordan@example.com",
    memberCount: 8,
  },
  {
    slug: "preview-north-side-rhythm",
    name: "North Side Rhythm",
    city: "Montreal",
    country: "Canada",
    status: "submitted",
    categories: ["openstyle", "breaking"],
    managerName: "Camille Tremblay",
    managerEmail: "camille@example.com",
    memberCount: 10,
  },
  {
    slug: "preview-little-giants",
    name: "Little Giants",
    city: "Ottawa",
    country: "Canada",
    status: "submitted",
    categories: ["u16_breaking"],
    managerName: "Priya Nair",
    managerEmail: "priya@example.com",
    memberCount: 6,
  },
  {
    slug: "preview-groove-theory",
    name: "Groove Theory",
    city: "Vancouver",
    country: "Canada",
    status: "submitted",
    categories: ["openstyle"],
    managerName: "Marcus Lee",
    managerEmail: "marcus@example.com",
    memberCount: 7,
  },
  {
    slug: "preview-next-gen-movement",
    name: "Next Gen Movement",
    city: "Hamilton",
    country: "Canada",
    status: "submitted",
    categories: ["u16_openstyle", "u16_breaking"],
    managerName: "Alex Kim",
    managerEmail: "alex@example.com",
    memberCount: 5,
  },
  {
    slug: "preview-midnight-cypher",
    name: "Midnight Cypher",
    city: "Toronto",
    country: "Canada",
    status: "draft",
    categories: [],
    managerName: "Sam Okafor",
    managerEmail: "sam@example.com",
    memberCount: 4,
  },
  {
    slug: "preview-underground-legacy",
    name: "Underground Legacy",
    city: "Calgary",
    country: "Canada",
    status: "draft",
    categories: [],
    managerName: "Taylor Brooks",
    managerEmail: "taylor@example.com",
    memberCount: 6,
  },
  {
    slug: "preview-freeze-frame",
    name: "Freeze Frame",
    city: "Detroit",
    country: "United States",
    status: "draft",
    categories: [],
    managerName: "Riley Chen",
    managerEmail: "riley@example.com",
    memberCount: 2,
  },
  {
    slug: "preview-street-poets",
    name: "Street Poets",
    city: null,
    country: null,
    status: "draft",
    categories: [],
    managerName: "Morgan Diaz",
    managerEmail: "morgan@example.com",
    memberCount: 0,
  },
];

const sampleDancers = [
  ["Jaylen", "Brooks", "J-Flow"],
  ["Mia", "Santos", null],
  ["Kenji", "Watanabe", "Kenzo"],
  ["Aaliyah", "Grant", null],
  ["Luca", "Moretti", "Spin"],
  ["Zara", "Hussain", "Z"],
  ["Diego", "Ramirez", null],
  ["Noah", "Fischer", "Nitro"],
  ["Imani", "Clarke", null],
  ["Theo", "Laurent", "Tempo"],
  ["Sofia", "Petrova", null],
  ["Malik", "Owusu", "Mojo"],
] as const;

function sampleMembers(crew: Omit<AdminCrew, "preview">, crewIndex: number): AdminCrewMember[] {
  const under16 = crew.categories.some((category) => category.startsWith("u16_"));
  return Array.from({ length: crew.memberCount }, (_, index) => {
    const [firstName, lastName, alias] =
      sampleDancers[(crewIndex * 3 + index) % sampleDancers.length];
    return {
      id: `${crew.slug}-member-${index + 1}`,
      firstName,
      lastName,
      alias,
      instagram: alias ? `${firstName.toLowerCase()}.${lastName.toLowerCase()}` : null,
      under16,
    };
  });
}

export const placeholderCrews: AdminCrew[] = sampleCrews.map((crew, index) => ({
  ...crew,
  preview: true,
  members: sampleMembers(crew, index),
}));
