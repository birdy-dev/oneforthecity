import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Container } from "@/src/components/blocks/container";
import { Logo } from "@/src/components/blocks/logo";

export function Footer() {
  const [copyrightYear] = useState(() => new Date().getFullYear());

  return (
    <footer className="flex-none py-16">
      <Container className="flex flex-col items-center justify-between md:flex-row">
        <Link to="/">
          <Logo />
        </Link>
        <div className="text-center md:text-left">
          <p className="mt-6 text-base text-slate-500 md:mt-0">
            Copyright &copy; {copyrightYear} One for the City.
          </p>
        </div>
      </Container>
    </footer>
  );
}
