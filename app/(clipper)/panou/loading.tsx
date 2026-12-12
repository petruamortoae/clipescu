/** The dashboard and the profile pages under it: title, figures, then the long lists. */
export default function DashboardLoading() {
  return (
    <main role="status" className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <span className="sr-only">Se încarcă</span>
      <div className="skeleton h-16 max-w-md rounded-card" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="skeleton h-28 rounded-card border border-border" />
        ))}
      </div>
      <div className="skeleton h-96 rounded-card border border-border" />
    </main>
  );
}
