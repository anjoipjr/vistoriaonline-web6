import { Check } from "lucide-react";

// Selo das fotos que não têm mais cobrança: trabalho já feito ou pedido quitado.
export function SeloPago({ className = "" }: { className?: string }) {
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-success px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-success-foreground ${className}`}><Check size={12} strokeWidth={3.5} />Pago</span>;
}
