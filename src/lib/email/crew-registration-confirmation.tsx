import { Body, Container, Head, Heading, Html, Preview, Text } from "react-email";

type CrewConfirmationProps = {
  crewName: string;
  division: string;
};

export default function CrewConfirmation({ crewName, division }: CrewConfirmationProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{crewName}'s crew registration is confirmed.</Preview>
      <Body>
        <Container>
          <Text style={{ color: "#1d4ed8", fontSize: "14px", fontWeight: 700, margin: 0 }}>
            One for the City
          </Text>
          <Heading as="h1" style={{ fontSize: "28px", margin: "12px 0 16px" }}>
            Crew registration confirmed
          </Heading>
          <Text>
            <strong>{crewName}</strong> is registered for the {division} crew battle.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

CrewConfirmation.getSubject = ({ crewName }: CrewConfirmationProps) =>
  `Crew registration confirmed for ${crewName}`;

CrewConfirmation.PreviewProps = {
  crewName: "River City Crew",
  division: "Breaking",
} satisfies CrewConfirmationProps;
