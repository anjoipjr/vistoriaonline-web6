import { PRINCIPAIS } from "./fotos";

// Preço das fotos do pedido. O serviço PHP repete esta regra em precoFoto()/tipoFoto() e é ele quem define a cobrança.
export const PRECOS = { principal: 300, adicional: 250, atualizacao: 299 } as const;
export type TipoCobranca = keyof typeof PRECOS;
export const ROTULOS_COBRANCA: Record<TipoCobranca, string> = { principal: "Principais", adicional: "Adicionais", atualizacao: "Atualizações" };
const ORDEM: TipoCobranca[] = ["principal", "adicional", "atualizacao"];

/** Qualquer foto de um pedido posterior é atualização, mesmo se ainda não tiver sido entregue. */
export function tipoCobranca(posicao: string, pedidoPosterior: boolean): TipoCobranca {
  if (pedidoPosterior) return "atualizacao";
  return (PRINCIPAIS as string[]).includes(posicao) ? "principal" : "adicional";
}
/** Valor de uma foto, em reais. A quantidade escolhida não muda o valor. */
export function precoDaFoto(posicao: string, pedidoPosterior: boolean): number { return PRECOS[tipoCobranca(posicao, pedidoPosterior)]; }

export type LinhaResumo = { tipo: TipoCobranca; quantidade: number; valor: string; subtotal: string };
/** Resumo do pedido em textos decimais ("850.00"), prontos para formatarMoeda. */
export function resumoPedido(itens: { posicao: string; pedidoPosterior: boolean }[]): { quantidade: number; linhas: LinhaResumo[]; total: string } {
  const linhas = ORDEM.flatMap((tipo) => {
    const quantidade = itens.filter((i) => tipoCobranca(i.posicao, i.pedidoPosterior) === tipo).length;
    return quantidade ? [{ tipo, quantidade, valor: PRECOS[tipo].toFixed(2), subtotal: (quantidade * PRECOS[tipo]).toFixed(2) }] : [];
  });
  return { quantidade: itens.length, linhas, total: linhas.reduce((soma, l) => soma + Number(l.subtotal), 0).toFixed(2) };
}
