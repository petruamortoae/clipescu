export default function AnalyticsLoading() {
  return (
    <main role="status" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <span className="sr-only">Se încarcă</span>
      <div className="skeleton h-16 max-w-md rounded-card" />
      <div className="skeleton h-96 rounded-card border border-border" />
    </main>
  );
}
