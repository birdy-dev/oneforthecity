import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from "react-email";

import { crewCategoryLabels, type CrewCategory } from "@/src/features/crew/crew-categories";

type CrewNotificationProps = {
  crewName: string;
  categories: readonly CrewCategory[];
  adminUrl: string;
};

export default function CrewNotification({
  crewName,
  categories,
  adminUrl,
}: CrewNotificationProps) {
  const battles = categories.map((category) => crewCategoryLabels[category]).join(" and ");
  return (
    <Html lang="en">
      <Head />
      <Preview>
        {crewName} registered for {battles}. View the lineup in admin.
      </Preview>
      <Body
        style={{
          backgroundColor: "#f1f5f9",
          fontFamily: "Arial, sans-serif",
          color: "#0f172a",
          margin: 0,
          padding: "32px 12px",
        }}
      >
        <Container style={{ maxWidth: 520, backgroundColor: "#ffffff", borderRadius: 16 }}>
          <Section
            style={{
              backgroundColor: "#0f172a",
              padding: "18px 28px",
              borderRadius: "16px 16px 0 0",
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "1.2px",
                margin: 0,
              }}
            >
              ONE FOR THE CITY <span style={{ color: "#93c5fd" }}>VOL. 7</span>
            </Text>
          </Section>
          <Section style={{ padding: "28px" }}>
            <Text style={{ color: "#1d4ed8", fontWeight: 700, fontSize: 14, margin: 0 }}>
              New crew registration
            </Text>
            <Heading
              as="h1"
              style={{
                fontSize: 30,
                lineHeight: "36px",
                letterSpacing: "-0.8px",
                margin: "4px 0 20px",
                overflowWrap: "anywhere",
              }}
            >
              {crewName}
            </Heading>
            <Section
              style={{
                backgroundColor: "#eff6ff",
                borderRadius: 10,
                padding: "14px 18px",
                marginBottom: 24,
              }}
            >
              <Text style={{ color: "#1e40af", fontSize: 13, margin: 0 }}>
                Battle {categories.length === 1 ? "category" : "categories"}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: 700, margin: "4px 0 0" }}>{battles}</Text>
            </Section>
            <Button
              href={adminUrl}
              style={{
                color: "#ffffff",
                backgroundColor: "#1d4ed8",
                borderRadius: 8,
                padding: "14px 22px",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              View crew in admin
            </Button>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

CrewNotification.getSubject = ({ crewName }: CrewNotificationProps) =>
  `New crew registration - ${crewName}`;

CrewNotification.PreviewProps = {
  crewName: "River City Crew",
  categories: ["breaking", "openstyle"],
  adminUrl: "https://oneforthecity.com/admin/crews/river-city-crew",
} satisfies CrewNotificationProps;
