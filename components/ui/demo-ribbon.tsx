/** Thin strip above every page when DEMO_MODE=true. Server component. */
function DemoRibbon() {
  if (process.env.DEMO_MODE !== "true") return null;
  return (
    <div
      data-slot="demo-ribbon"
      className="bg-warn px-4 py-1 text-center text-xs font-semibold text-bg"
    >
      DEMO: artiști fictivi, cifre simulate
    </div>
  );
}

export { DemoRibbon };
