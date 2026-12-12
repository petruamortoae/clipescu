/** Shown under the header at once, while a page of the clipper area loads its data. */
export default function ClipperLoading() {
  return (
    <main role="status" className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <span className="sr-only">Se încarcă</span>
      <div className="skeleton h-16 max-w-md rounded-card" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="skeleton h-72 rounded-card border border-border" />
        ))}
      </div>
    </main>
  );
}
