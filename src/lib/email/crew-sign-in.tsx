import { Body, Container, Head, Heading, Html, Preview, Text } from "react-email";

type CrewSignInProps = { otp: string };

export default function CrewSignIn({ otp }: CrewSignInProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>Verify your email to manage your One for the City crews.</Preview>
      <Body>
        <Container>
          <Heading as="h1">Verify your email for One for the City</Heading>
          <Text>
            Your verification code is <strong>{otp}</strong>.
          </Text>
          <Text>This code is valid for up to five minutes.</Text>
        </Container>
      </Body>
    </Html>
  );
}

CrewSignIn.getSubject = () => "Your One for the City verification code";

CrewSignIn.PreviewProps = { otp: "123456" } satisfies CrewSignInProps;
