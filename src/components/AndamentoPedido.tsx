import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { finalizarPedido, definirAnalise, type Vistoria } from "@/lib/external.functions";
import { ETAPAS, etapasConcluidas, ANALISES, type Analise } from "@/lib/pedido";
import { dataHora } from "@/lib/vistorias";
import { Cronometro } from "@/components/Cronometro";
import { LinkPublico } from "@/components/LinkPublico";
import { Button } from "@/components/ui/button";
import { useConfirmar } from "@/components/Confirmar";

export function AndamentoPedido({ v, admin, dono }: { v: Vistoria; admin: boolean; dono: boolean }) {
  const qc = useQueryClient(); const finalizar = useServerFn(finalizarPedido); const analisar = useServerFn(definirAnalise);
  const { confirmar, dialogo } = useConfirmar();
  const atualizar = () => qc.invalidateQueries({ queryKey: ["vistorias"] });
  const erro = (e: Error) => toast.error(e.message);
  const fim = useMutation({ mutationFn: finalizar, onSuccess: async () => { await atualizar(); toast.success("Pedido finalizado e link liberado."); }, onError: erro });
  const analise = useMutation({ mutationFn: analisar, onSuccess: atualizar, onError: erro });
  const andamento = v.pedido?.andamento; const etapas = etapasConcluidas(v.pedido);
  return <section aria-label="Andamento do pedido" className="mt-5 space-y-4 rounded-lg border bg-card p-4">
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">{ETAPAS.map((nome, i) => <li key={nome} aria-current={etapas === i + 1 ? "step" : undefined} className={`rounded-md border p-3 text-sm font-semibold ${etapas >= i + 1 ? "border-success bg-success/10 text-success-strong" : "text-muted-foreground"}`}><span className="mr-2">{i + 1}.</span>{nome}</li>)}</ol>
    {v.pedido?.pendente && <p className="text-sm">{v.pedido.pendente.informado_em ? "Pagamento informado · aguardando conferência do administrador." : "Aguardando pagamento. O prazo começa quando o administrador confirmar o recebimento."}</p>}
    {andamento?.status === "pago" && <div className="space-y-2"><h2 className="text-lg font-semibold">Em produção</h2><p className="text-sm text-muted-foreground">Pagamento confirmado {andamento.pago_em ? dataHora(andamento.pago_em) : ""}. Entrega em até 24 horas.</p>{andamento.prazo_em && <p>Tempo restante: <Cronometro ate={andamento.prazo_em} className="font-bold" /></p>}{admin && <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/vistoria/$id" params={{ id: v.id }}>Enviar fotos do pedido</Link></Button><Button disabled={fim.isPending} onClick={async () => { if (await confirmar({ titulo: "Finalizar pedido?", texto: "Todas as fotos solicitadas devem estar enviadas. O link público será liberado por 24 horas.", confirmar: "Finalizar e liberar link", irreversivel: false })) fim.mutate({ data: { id: v.id } }); }}>{fim.isPending ? "Finalizando…" : "Finalizar e liberar link"}</Button></div>}</div>}
    {andamento?.status === "finalizado" && <div className="space-y-3"><h2 className="text-lg font-semibold">Serviço finalizado</h2>{v.link_publico && <>{admin ? <LinkPublico id={v.id} placa={v.placa} token={v.link_publico} /> : <Button asChild variant="outline"><Link to="/publico/$token" params={{ token: v.link_publico }}>Abrir link público</Link></Button>}{v.link_expira_em && <p className="text-sm text-muted-foreground">Link válido até {dataHora(v.link_expira_em)}.</p>}</>}{dono && <div className="max-w-sm space-y-2"><label htmlFor="analise-cliente" className="text-sm font-semibold">Meu controle interno</label><select id="analise-cliente" className="field-select" value={v.analise ?? "pre_analise"} disabled={analise.isPending} onChange={e => analise.mutate({ data: { id: v.id, status: e.target.value as Analise } })}>{ANALISES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}</select><p className="text-xs text-muted-foreground">Esta situação é apenas sua e não altera a entrega do serviço.</p></div>}</div>}
    {dialogo}
  </section>;
}
