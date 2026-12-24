import type { ReactNode } from "react";
import { FieldRegion } from "@/components/field/field-region";
import { FieldSlot } from "@/components/field/field-slot";
import { MotionToggle } from "@/components/field/motion-toggle";

/**
 * A full screen of copy under the stars. They gather above it on phones and to
 * the right of it on wide screens.
 *
 * No `overflow-hidden` here: it clips the buttons on short screens.
 */
export function Opening({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      // pt-14 clears the fixed header
      className="relative flex min-h-svh flex-col px-safe pt-14 pb-10 wide:justify-center lg:pb-14 print:min-h-0"
    >
      <FieldRegion targetId={id} shape="scatter" />
      <FieldSlot
        shape="scatter"
        // wider than a phone and tucked behind the name, so it reads as sky
        // and not as a picture above the text
        className="-mx-[25%] -mb-20 min-h-52 flex-1 wide:absolute wide:inset-y-0 wide:right-0 wide:m-0 wide:w-[60%]"
      />

      <div className="relative isolate mx-auto w-full max-w-page">
        {/* keeps the copy readable over the stars, without hiding them */}
        <div
          className="pointer-events-none absolute -inset-x-8 -top-8 -bottom-10 -z-10 bg-linear-to-b from-transparent via-background/75 via-12% to-background wide:hidden"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -inset-y-[50vh] -left-[50vw] -z-10 hidden w-[calc(50vw+56rem)] bg-linear-to-r from-background from-50% via-background/80 to-transparent wide:block"
          aria-hidden="true"
        />
        {children}
      </div>

      <MotionToggle
        iconOnly
        className="absolute right-2 bottom-4 flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-primary sm:right-4"
      />
    </section>
  );
}
