import { Link } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { Logo } from "@/src/components/blocks/logo";

export function Header() {
  return (
    <header className="relative z-50 flex-none pt-10 lg:pt-11">
      <Container className="flex justify-center sm:justify-start">
        <Link to="/">
          <Logo />
        </Link>
      </Container>
    </header>
  );
}
