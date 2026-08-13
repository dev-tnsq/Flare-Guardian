import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { RiskComparison } from "@/components/landing/RiskComparison";
import { ConfidentialCompute } from "@/components/landing/ConfidentialCompute";
import { PolicyBuilderPreview } from "@/components/landing/PolicyBuilderPreview";
import { Features } from "@/components/landing/Features";
import { TrustSection } from "@/components/landing/TrustSection";
import { CtaSection, Footer } from "@/components/landing/CtaFooter";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <Hero />
        <RiskComparison />
        <ConfidentialCompute />
        <PolicyBuilderPreview />
        <Features />
        <TrustSection />
        <CtaSection />
      </main>
      <Footer />
    </>
  );
}
