import { Body, Head, Html, Text } from "react-email";

import { crewCategoryLabels, type CrewCategory } from "@/src/features/crew/crew-categories";

type CrewNotificationProps = {
  crewName: string;
  categories: readonly CrewCategory[];
};

export default function CrewNotification({ crewName, categories }: CrewNotificationProps) {
  return (
    <Html lang="en">
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", color: "#0f172a" }}>
        <Text>
          <strong>{crewName}</strong> registered for One for the City Vol. 7 in{" "}
          {categories.map((category) => crewCategoryLabels[category]).join(" and ")}.
        </Text>
      </Body>
    </Html>
  );
}

CrewNotification.getSubject = ({ crewName }: CrewNotificationProps) =>
  `New crew registration - ${crewName}`;

CrewNotification.PreviewProps = {
  crewName: "River City Crew",
  categories: ["breaking", "openstyle"],
} satisfies CrewNotificationProps;
