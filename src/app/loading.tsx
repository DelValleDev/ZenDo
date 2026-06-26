export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)]">
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-500 animate-pulse mb-4" />
      <div className="space-y-2 w-48">
        <div className="h-3 bg-gray-200 rounded-full animate-pulse" />
        <div className="h-3 bg-gray-100 rounded-full animate-pulse w-3/4 mx-auto" />
      </div>
    </div>
  );
}
