import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border-subtle/60 bg-bg/80 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/brand/guardian-emblem-dark.png" alt="" width={28} height={28} className="rounded-md" />
          <span className="font-[family-name:var(--font-display)] text-[15px] font-semibold tracking-tight">
            Flare Guardian
          </span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm text-text-secondary md:flex">
          <a href="#how-it-works" className="transition hover:text-text-primary">
            How it works
          </a>
          <a href="#confidential-compute" className="transition hover:text-text-primary">
            Confidential compute
          </a>
          <a href="#policy-builder" className="transition hover:text-text-primary">
            Policy builder
          </a>
          <a href="#trust" className="transition hover:text-text-primary">
            Verification
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-full bg-gradient-flare px-4 py-2 text-sm font-semibold text-black transition hover:opacity-90"
          >
            Protect My Position
          </Link>
        </div>
      </Container>
    </header>
  );
}
