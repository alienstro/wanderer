/** Portraits that stand next to each other at the top of a `.stage` and fade into it. They are only pictures. */
export function Lineup({ srcs }: { srcs: string[] }) {
  if (srcs.length === 0) {
    return null;
  }
  return (
    <div aria-hidden="true" className="stage-lineup">
      {srcs.map((src) => (
        <img key={src} src={src} alt="" />
      ))}
    </div>
  );
}
