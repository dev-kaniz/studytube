export default function Loading() {
  return (
    <main aria-label="Loading StudyTube" className="grid-bg min-h-screen px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-8 h-4 w-32 rounded bg-white/10" />
        <div className="mb-3 h-9 w-64 max-w-full rounded-xl bg-white/10" />
        <div className="mb-8 h-4 w-96 max-w-full rounded bg-white/5" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="glass overflow-hidden rounded-2xl p-4">
              <div className="mb-4 aspect-video rounded-xl bg-white/10" />
              <div className="mb-2 h-4 w-4/5 rounded bg-white/10" />
              <div className="h-3 w-2/5 rounded bg-white/5" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
