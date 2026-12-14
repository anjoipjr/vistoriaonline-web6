import type { Pedido } from "./external.functions";

// Etapas do pedido, na ordem em que acontecem.
export const ETAPAS = ["Pedido feito", "Pagamento confirmado", "Em produção", "Finalizado"] as const;
/** Quantas etapas já foram concluídas: 0 (nada pedido), 1 (aguardando pagamento), 2 (pago, em produção) ou 4 (finalizado). */
export function etapasConcluidas(pedido: Pedido | undefined): 0 | 1 | 3 | 4 {
  if (!pedido) return 0;
  if (pedido.pendente) return 1;
  if (pedido.andamento?.status === "pago") return 3;
  if (pedido.andamento?.status === "finalizado") return 4;
  return 0;
}
// Controle do próprio cliente depois do pedido finalizado.
export const ANALISES = [["pre_analise", "Pré-análise"], ["em_analise", "Em análise"], ["aprovado", "Aprovado"]] as const;
export type Analise = (typeof ANALISES)[number][0];
export function rotuloAnalise(valor: string | null | undefined): string { return ANALISES.find(([k]) => k === valor)?.[1] ?? ""; }
/** Tempo restante como 23:59:59 (ou "2d 03:10:00"); vazio quando o prazo acabou. */
export function tempoRestante(ate: string, agora: number): string {
  const s = Math.floor((new Date(ate).getTime() - agora) / 1000);
  if (!(s > 0)) return "";
  const dois = (n: number) => String(n).padStart(2, "0");
  const dias = Math.floor(s / 86400);
  return `${dias ? `${dias}d ` : ""}${dois(Math.floor((s % 86400) / 3600))}:${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`;
}
