export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-7 w-48 rounded bg-zinc-200" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-lg bg-zinc-100" />
        ))}
      </div>
      <div className="h-64 rounded-lg bg-zinc-100" />
    </div>
  );
}
