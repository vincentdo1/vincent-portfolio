const base =
  "inline-flex h-12 items-center justify-center gap-2 px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors sm:px-6 sm:tracking-[0.2em]";

/** The two button looks. The notch belongs to the filled one alone. */
export const button = {
  primary: `${base} tactical-chip bg-primary text-primary-foreground hover:bg-foreground`,
  outline: `${base} border border-border-strong text-foreground hover:border-primary hover:text-primary`,
} as const;
