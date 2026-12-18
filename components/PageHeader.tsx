export default function PageHeader({ org, title }: { org: string; title: string }) {
  return (
    <header className="h-16 border-b border-graphite-700 flex items-center px-6">
      <div>
        <p className="text-[11px] uppercase tracking-wide text-graphite-400">{org}</p>
        <h1 className="font-display text-base text-graphite-100">{title}</h1>
      </div>
    </header>
  );
}
