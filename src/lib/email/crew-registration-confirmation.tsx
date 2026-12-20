import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "react-email";

import { crewCategoryLabels, type CrewCategory } from "@/src/features/crew/crew-categories";

type CrewConfirmationProps = {
  crewName: string;
  categories: readonly CrewCategory[];
  manageUrl: string;
  publicUrl: string;
};

export default function CrewConfirmation({
  crewName,
  categories,
  manageUrl,
  publicUrl,
}: CrewConfirmationProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{crewName} is registered for One for the City Vol. 7.</Preview>
      <Body
        style={{
          backgroundColor: "#f1f5f9",
          fontFamily: "Arial, sans-serif",
          color: "#0f172a",
          margin: 0,
          padding: "32px 12px",
        }}
      >
        <Container style={{ backgroundColor: "#ffffff", borderRadius: 16, maxWidth: 520 }}>
          <Section style={{ padding: "32px 28px" }}>
            <Text
              style={{
                color: "#1d4ed8",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: "1px",
                margin: 0,
              }}
            >
              ONE FOR THE CITY VOL. 7
            </Text>
            <Heading
              as="h1"
              style={{
                fontSize: 28,
                lineHeight: "34px",
                letterSpacing: "-0.8px",
                margin: "16px 0 8px",
              }}
            >
              Registration confirmed
            </Heading>
            <Text style={{ fontSize: 16, lineHeight: "24px", margin: 0, overflowWrap: "anywhere" }}>
              <strong>{crewName}</strong> is registered to battle in Edmonton. See you June 25-27,
              2027!
            </Text>
            <Section
              style={{
                backgroundColor: "#eff6ff",
                borderRadius: 10,
                padding: "16px 20px",
                margin: "24px 0",
              }}
            >
              <Text style={{ color: "#1e40af", margin: 0, fontSize: 13 }}>
                Battle {categories.length === 1 ? "category" : "categories"}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: 700, margin: "4px 0 0" }}>
                {categories.map((category) => crewCategoryLabels[category]).join(" and ")}
              </Text>
            </Section>
            <Button
              href={manageUrl}
              style={{
                backgroundColor: "#1d4ed8",
                color: "#ffffff",
                padding: "14px 22px",
                borderRadius: 8,
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              Manage your crew
            </Button>
            <Text style={{ margin: "18px 0 0", fontSize: 15 }}>
              <Link href={publicUrl} style={{ color: "#1d4ed8", textDecoration: "underline" }}>
                View your crew on the website
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

CrewConfirmation.getSubject = ({ crewName }: CrewConfirmationProps) =>
  `Crew registration confirmed for ${crewName}`;

CrewConfirmation.PreviewProps = {
  crewName: "River City Crew",
  categories: ["breaking", "openstyle"],
  manageUrl: "https://oneforthecity.com/manager/crews/river-city-crew",
  publicUrl: "https://oneforthecity.com/2027/crew/0123456789abcdef",
} satisfies CrewConfirmationProps;
