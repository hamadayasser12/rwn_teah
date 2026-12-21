export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl bg-[#16233d]" />
          <div className="h-4 w-72 rounded-lg bg-[#111c33]" />
        </div>
        <div className="h-10 w-32 rounded-xl bg-[#16233d]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-[#1e2d4a] bg-[#0d1629]"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-2xl border border-[#1e2d4a] bg-[#0d1629]" />
        <div className="h-64 rounded-2xl border border-[#1e2d4a] bg-[#0d1629]" />
      </div>
    </div>
  );
}
