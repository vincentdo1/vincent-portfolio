"use client";

import { useEffect } from "react";

/**
 * Marks the header link whose section crosses the middle of the viewport with
 * `aria-current`, which `.nav-link` in globals.css underlines. Works on links
 * the server already rendered, so the header itself stays a server component.
 */
export function NavSpy({ ids }: { ids: string[] }) {
  const key = ids.join(" ");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const link = document.querySelector(
            `header nav a[href="#${target.id}"]`,
          );
          if (isIntersecting) link?.setAttribute("aria-current", "true");
          else link?.removeAttribute("aria-current");
        }
      },
      // a line across the middle of the viewport
      { rootMargin: "-50% 0px" },
    );
    for (const id of key.split(" ")) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [key]);

  return null;
}
