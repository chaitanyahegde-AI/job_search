export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4.35-4.35" />
          <path d="M8.5 11.5 10.5 13.5 14 9.5" />
        </svg>
      </span>
      <span>
        Shadow<span className="text-brand-600 dark:text-brand-400">Me</span>
      </span>
    </span>
  );
}
