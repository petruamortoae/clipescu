/** One campaign: title, campaign card, then the tabs with clips. */
export default function CampaignLoading() {
  return (
    <main role="status" className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <span className="sr-only">Se încarcă</span>
      <div className="skeleton h-16 max-w-xl rounded-card" />
      <div className="skeleton h-56 rounded-card border border-border" />
      <div className="skeleton h-12 max-w-md rounded-card" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="skeleton aspect-9/16 rounded-card border border-border" />
        ))}
      </div>
    </main>
  );
}
