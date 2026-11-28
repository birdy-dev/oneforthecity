import emmaImage from "@/src/routes/2026/-components/emma.jpg?url";
import genieImage from "@/src/routes/2026/-components/genie.png?url";
import ladycImage from "@/src/routes/2026/-components/lady-c.jpg?url";
import nobunagaImage from "@/src/routes/2026/-components/nobunaga.jpg?url";
import ontonImage from "@/src/routes/2026/-components/onton.jpg?url";
import rubixImage from "@/src/routes/2026/-components/rubix.jpg?url";
import stormImage from "@/src/routes/2026/-components/storm.jpg?url";

type Person = {
  name: string;
  role: string;
  image: string;
  instagram: string;
};

const people: Person[] = [
  {
    name: "Nobunaga",
    role: "DJ",
    image: nobunagaImage,
    instagram: "https://www.instagram.com/nobunagalewing",
  },
  {
    name: "Genie",
    role: "MC",
    image: genieImage,
    instagram: "https://www.instagram.com/genieboss",
  },
  {
    name: "Storm",
    role: "Judge",
    image: stormImage,
    instagram: "https://www.instagram.com/storm_serious",
  },
  {
    name: "Rubix",
    role: "Judge",
    image: rubixImage,
    instagram: "https://www.instagram.com/rubix_criminalz",
  },
  {
    name: "Lady C",
    role: "Judge",
    image: ladycImage,
    instagram: "https://www.instagram.com/carolineladyc",
  },
  {
    name: "Emma",
    role: "Judge",
    image: emmaImage,
    instagram: "https://www.instagram.com/bgirl.emmaa",
  },
  {
    name: "Onton",
    role: "Judge",
    image: ontonImage,
    instagram: "https://www.instagram.com/ontonsnc",
  },
];

export function People() {
  return (
    <section className="mx-auto max-w-5xl" id="people">
      <div className="grid w-full grid-cols-2 gap-8 md:grid-cols-4">
        {people.map((person) => (
          <div
            className="relative flex flex-col items-center overflow-clip rounded-xl transition-shadow hover:shadow"
            key={person.name}
          >
            <div className="items-ends absolute z-10 flex w-full justify-end p-2">
              <span className="block w-fit rounded-full bg-gray-200 px-2 text-xs text-gray-600">
                {person.role}
              </span>
            </div>
            <img
              alt=""
              className="aspect-square size-full object-cover object-top grayscale"
              src={person.image}
              width={200}
              height={200}
            />
            <div className="w-full rounded-b-xl border-x border-b p-2 text-center">
              <h3 className="text-lg/8 font-semibold tracking-tight text-gray-900">
                {person.name}
              </h3>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
