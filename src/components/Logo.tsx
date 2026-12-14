// Marca "Vistoria Online": V de aprovado em uma bola verde, com o nome em letra simples.
export function Logo({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-2 ${className}`}>
    <svg viewBox="0 0 32 32" aria-hidden className="size-8 shrink-0 sm:size-9"><circle cx="16" cy="16" r="16" fill="var(--success)" /><path d="M8.5 15.5l5.5 6.5 9.5-12.5" fill="none" stroke="var(--success-foreground)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    <span className="whitespace-nowrap font-sans text-xl font-bold tracking-tight sm:text-2xl">Vistoria <span className="text-success-strong">Online</span></span>
  </span>;
}
