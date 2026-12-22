import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { button } from "@/components/button";
import { FieldBackdrop } from "@/components/field/field-backdrop";
import { Opening } from "@/components/sections/opening";
import { notFound, site } from "@/lib/content";

export const metadata: Metadata = {
  title: `${notFound.kicker} // ${site.name}`,
  // a missing page has no address of its own to point to
  alternates: {},
  openGraph: null,
  twitter: null,
};

export default function NotFound() {
  return (
    <div className="relative overflow-x-clip">
      <FieldBackdrop />
      <main className="relative z-10">
        <Opening id="not-found">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">
            {notFound.kicker}
          </p>
          <h1
            id="not-found-heading"
            className="-ml-[0.03em] mt-4 font-display text-[45vw] uppercase leading-[0.82] sm:text-[min(30vw,42svh)]"
          >
            {notFound.title}
          </h1>
          <p className="mt-5 max-w-md leading-relaxed text-foreground/90 sm:text-lg lg:mt-7 lg:text-xl">
            {notFound.body}
          </p>
          <Link href="/" className={`mt-6 ${button.primary}`}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {notFound.link}
          </Link>
        </Opening>
      </main>
    </div>
  );
}
