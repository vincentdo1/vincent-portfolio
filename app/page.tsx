import { ArrowUp, Github, Linkedin } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { FieldBackdrop } from "@/components/field/field-backdrop";
import { MotionToggle } from "@/components/field/motion-toggle";
import { Intro } from "@/components/sections/intro";
import { FeaturedWork } from "@/components/sections/featured-work";
import { ExperienceSection } from "@/components/sections/experience";
import { ProfileSection } from "@/components/profile/profile-section";
import { ContactSection } from "@/components/sections/contact-section";
import { ScrollReveal } from "@/components/scroll-reveal";
import { ContactProvider } from "@/components/contact/contact-provider";
import { experiences, projects, site } from "@/lib/content";

// read from the role list so it follows job changes
const currentEmployer = experiences.find((e) => e.current)?.company;

// https://developers.google.com/search/docs/appearance/structured-data/profile-page
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  mainEntity: {
    "@type": "Person",
    name: site.name,
    jobTitle: site.role,
    url: site.home,
    ...(currentEmployer && {
      worksFor: { "@type": "Organization", name: currentEmployer },
    }),
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "University of Illinois Urbana-Champaign",
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Chicago",
      addressRegion: "IL",
      addressCountry: "US",
    },
    sameAs: [site.github, site.linkedin, site.chesscom],
    // the two projects, so they can be found outside the page
    subjectOf: projects.map((p) => ({
      "@type": "CreativeWork",
      name: p.name,
      url: p.links[0]?.href,
    })),
  },
};

export default function Home() {
  return (
    <div
      id="top"
      // overflow-x-CLIP, never -hidden: hidden makes this div the sticky
      // containing scrollport and silently un-pins anything sticky inside
      className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-foreground overflow-x-clip relative"
    >
      <a href="#main-content" className="skip-link print:hidden">
        Skip to content
      </a>

      <FieldBackdrop />

      <ContactProvider>
        <TopBar />
        <ScrollReveal />

        {/* tabIndex={-1} so the skip link moves focus here, not just scroll */}
        <main id="main-content" tabIndex={-1} className="relative z-10">
          <Intro />
          <FeaturedWork />
          <ExperienceSection />
          <ProfileSection />
          <ContactSection />
        </main>

        <footer className="relative z-10 border-t border-border/60 px-safe py-5 print:hidden">
          {/* DOM order matches visual order, so Tab follows what you see; no
              `order-first` or `flex-col-reverse` here */}
          <div className="mx-auto max-w-page flex flex-col sm:flex-row-reverse items-center justify-between gap-4">
            <nav
              aria-label="Footer"
              className="flex flex-wrap items-center justify-center gap-1"
            >
              <MotionToggle className="inline-flex h-11 items-center gap-2 px-4 font-mono text-[11px] lg:text-[0.6875rem] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-primary" />
              <a
                href="#top"
                className="inline-flex items-center gap-2 h-11 px-4 border border-border-strong hover:border-primary hover:text-primary text-muted-foreground transition-colors font-mono text-[11px] lg:text-[0.6875rem] uppercase tracking-[0.2em]"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                Back to top
              </a>
              <a
                href={site.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub (opens in new tab)"
                className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-primary transition-colors"
              >
                <Github className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={site.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn (opens in new tab)"
                className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-primary transition-colors"
              >
                <Linkedin className="h-4 w-4" aria-hidden="true" />
              </a>
            </nav>

            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              © {new Date().getFullYear()} {site.name}
            </p>
          </div>
        </footer>
      </ContactProvider>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </div>
  );
}
