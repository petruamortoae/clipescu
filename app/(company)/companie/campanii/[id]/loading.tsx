/** Shown under the campaign header at once, while a tab loads its data. */
export default function CampaignLoading() {
  return (
    <div role="status" className="flex flex-col gap-8">
      <span className="sr-only">Se încarcă</span>
      <div className="skeleton h-32 rounded-card border border-border" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="skeleton aspect-9/16 rounded-card border border-border" />
        ))}
      </div>
    </div>
  );
}
