/** The one heading style for every section after the intro. */
export function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: string;
}) {
  return (
    <h2
      id={id}
      className="font-display text-6xl uppercase leading-[0.85] sm:text-7xl lg:text-8xl"
    >
      {children}
    </h2>
  );
}
