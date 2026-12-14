import { AndamentoPedido } from "@/components/AndamentoPedido";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { ArrowRight, Camera, Check, Copy, QrCode } from "lucide-react";
import { vistoriaQuery, sessaoQuery, usuariosQuery } from "@/lib/vistorias";
import { criarPedido, confirmarPagamento, definirResponsavel, informarPagamento } from "@/lib/external.functions";
import { POSICOES, PRINCIPAIS } from "@/lib/fotos";
import type { PosicaoFoto } from "@/lib/fotos";
import { PRECOS, ROTULOS_COBRANCA, precoDaFoto, resumoPedido } from "@/lib/precos";
import { formatarMoeda } from "@/lib/moeda";
import { REFERENCIAS } from "@/lib/referencias";
import { Button } from "@/components/ui/button";
import { SeloPago } from "@/components/SeloPago";
import { useConfirmar } from "@/components/Confirmar";

export const Route = createFileRoute("/pedido/$id")({
  head: () => ({ meta: [{ title: "Fotos do pedido — Vistoria Online" }, { name: "description", content: "Escolha as fotos da vistoria, veja o resumo e pague por PIX." }, { property: "og:title", content: "Fotos do pedido — Vistoria Online" }, { property: "og:description", content: "Escolha as fotos da vistoria, veja o resumo e pague por PIX." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(vistoriaQuery(params.id)),
  component: PedidoFotos,
  errorComponent: () => <main className="p-8"><p>Não foi possível abrir o pedido. Faça login ou verifique a conexão.</p><Link to="/" className="mt-4 block underline">Voltar ao início</Link></main>,
  notFoundComponent: () => <main className="p-8"><p>Pedido não encontrado.</p><Link to="/" className="mt-4 block underline">Voltar ao início</Link></main>,
});

const GRUPOS: PosicaoFoto["grupo"][] = ["Externo", "Interno", "Identificação", "Pneus e motor"];
const reais = (n: number) => formatarMoeda(n.toFixed(2));

function PedidoFotos() {
  const { id } = Route.useParams();
  const { data: v } = useSuspenseQuery(vistoriaQuery(id));
  const sessao = useQuery(sessaoQuery());
  const admin = !!sessao.data && sessao.data.admin !== false;
  const qc = useQueryClient();
  const informar = useServerFn(informarPagamento);
  const avisoPagamento = useMutation({ mutationFn: informar, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["vistorias"] }); toast.success("Pagamento informado. Aguarde a conferência do administrador."); }, onError: (e) => toast.error(e.message) });
  const gerar = useServerFn(criarPedido); const darBaixa = useServerFn(confirmarPagamento); const atribuir = useServerFn(definirResponsavel);
  const { confirmar, dialogo } = useConfirmar();
  const pendente = v.pedido?.pendente ?? null;
  // Em pedidos posteriores, posições entregues podem ser pedidas novamente por R$ 299.
  const pagas = new Set([...(v.pedido?.pagas ?? []), ...Object.keys(v.fotos)]);
  const pedidoPosterior = !!v.pedido?.andamento;
  const indisponiveis = pedidoPosterior ? new Set(v.pedido?.em_producao ?? []) : pagas;
  const [selecionadas, setSelecionadas] = useState<string[]>(() => pendente?.fotos ?? []);
  const [busy, setBusy] = useState("");
  const escolha = selecionadas.filter((k) => !indisponiveis.has(k));
  const resumo = resumoPedido(escolha.map((posicao) => ({ posicao, pedidoPosterior })));
  const igualAoPendente = !!pendente && pendente.fotos.length === escolha.length && pendente.fotos.every((k) => escolha.includes(k));
  const livres = POSICOES.filter((p) => !indisponiveis.has(p.key)).map((p) => p.key as string);

  const alternar = (k: string) => setSelecionadas((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  async function rodar(chave: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(chave);
    try { await fn(); await qc.invalidateQueries({ queryKey: ["vistorias"] }); toast.success(ok); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível concluir."); }
    finally { setBusy(""); }
  }
  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); toast.success("Código PIX copiado."); }
    catch { toast.error("Não foi possível copiar. Selecione o código e copie."); }
  }
  async function baixa() {
    if (!pendente) return;
    if (!await confirmar({ titulo: "Confirmar o pagamento?", texto: `As ${pendente.quantidade} fotos deste pedido (${formatarMoeda(pendente.total)}) passam a aparecer como pagas.`, confirmar: "Confirmar pagamento", irreversivel: false })) return;
    await rodar("baixa", () => darBaixa({ data: { id } }), "Pagamento confirmado.");
    setSelecionadas([]);
  }

  return <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
    <p className="text-sm text-muted-foreground">{v.placa} · {v.marca} {v.modelo}</p>
    <h1 className="font-display text-3xl font-bold uppercase sm:text-4xl">Fotos do pedido</h1>
    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{pedidoPosterior ? <>Neste novo pedido, cada foto custa {reais(PRECOS.atualizacao)}, mesmo que ainda não tenha sido entregue.</> : <>Marque as fotos que você quer receber. Cada foto principal custa {reais(PRECOS.principal)} e cada adicional, {reais(PRECOS.adicional)}.</>}</p>
    {!v.pedido && <p role="note" className="mt-4 rounded-lg border border-yellow-500/60 bg-yellow-400/20 px-3 py-2 text-sm">O servidor ainda não recebeu a versão com pedidos e pagamentos. Você pode simular a escolha, mas a cobrança só é gerada depois da atualização.</p>}

    <AndamentoPedido v={v} admin={admin} dono={!!sessao.data && v.dono === sessao.data.usuario} />
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelecionadas(PRINCIPAIS.filter((k) => !indisponiveis.has(k)))}>Só as principais</Button>
          <Button variant="outline" size="sm" onClick={() => setSelecionadas(livres)}>Todas</Button>
          <Button variant="outline" size="sm" disabled={!escolha.length} onClick={() => setSelecionadas([])}>Limpar</Button>
        </div>
        {GRUPOS.map((g) => <section key={g} aria-label={g}>
          <h2 className="mb-3 font-display text-xl font-bold uppercase">{g}</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-3">
            {POSICOES.filter((p) => p.grupo === g).map((p) => {
              const foto = v.fotos[p.key]; const bloqueada = indisponiveis.has(p.key); const marcada = !bloqueada && selecionadas.includes(p.key);
              const corpo = <>
                <span className="relative block"><img src={foto?.url || REFERENCIAS[p.key]} alt={foto ? p.titulo : `Exemplo: ${p.titulo}`} loading="lazy" className={`aspect-[3/2] w-full object-cover ${foto ? "" : "opacity-80"}`} />
                  <span className="absolute left-2 top-2">{bloqueada ? <SeloPago /> : <span className="rounded-full bg-background/95 px-2 py-0.5 text-xs font-bold shadow-xs">{reais(precoDaFoto(p.key, pedidoPosterior))}</span>}</span>
                  {!bloqueada && <span aria-hidden className={`absolute right-2 top-2 flex size-6 items-center justify-center rounded-md border-2 ${marcada ? "border-primary bg-primary text-primary-foreground" : "border-foreground/40 bg-background/90"}`}>{marcada && <Check size={14} strokeWidth={3.5} />}</span>}
                </span>
                <span className="block p-3"><span className="block text-sm font-semibold">{p.titulo}</span><span className="mt-0.5 block text-xs text-muted-foreground">{bloqueada ? (foto ? "Foto disponível" : "Paga · aguardando a foto") : p.dica}</span></span>
              </>;
              return <li key={p.key}>{bloqueada
                ? <div className="h-full overflow-hidden rounded-lg border bg-card">{corpo}</div>
                : <button type="button" aria-pressed={marcada} aria-label={`${p.titulo} · ${reais(precoDaFoto(p.key, pedidoPosterior))}`} onClick={() => alternar(p.key)} className={`block h-full w-full overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary ${marcada ? "border-primary ring-2 ring-primary/40" : ""}`}>{corpo}</button>}</li>;
            })}
          </ul>
        </section>)}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <section aria-label="Resumo do pedido" className="rounded-lg border bg-card p-4">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase"><Camera size={18} className="text-primary" />Resumo</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Fotos selecionadas</dt><dd className="font-semibold">{resumo.quantidade}</dd></div>
            {resumo.linhas.map((l) => <div key={l.tipo} className="flex justify-between gap-3"><dt className="text-muted-foreground">{ROTULOS_COBRANCA[l.tipo]} · {l.quantidade} × {formatarMoeda(l.valor)}</dt><dd className="font-semibold">{formatarMoeda(l.subtotal)}</dd></div>)}
            <div className="flex items-baseline justify-between gap-3 border-t pt-3"><dt className="font-semibold">Total</dt><dd className="font-display text-3xl font-bold">{formatarMoeda(resumo.total) || "R$ 0,00"}</dd></div>
          </dl>
          {escolha.length > 0 && <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto border-t pt-3 text-xs text-muted-foreground">{POSICOES.filter((p) => escolha.includes(p.key)).map((p) => <li key={p.key} className="flex justify-between gap-2"><span className="min-w-0 truncate">{p.titulo}</span><span className="shrink-0">{reais(precoDaFoto(p.key, pedidoPosterior))}</span></li>)}</ul>}
          {(!igualAoPendente || !pendente?.pix) && <Button className="mt-4 w-full" size="lg" disabled={!escolha.length || !!busy || (!admin && !!pendente?.informado_em)} onClick={() => void rodar("pedido", () => gerar({ data: { id, fotos: escolha } }), "Pedido registrado.")}><QrCode size={18} />{busy === "pedido" ? "Gerando…" : pendente && igualAoPendente ? "Gerar QR Code do PIX" : pendente ? "Atualizar pagamento" : "Gerar pagamento PIX"}</Button>}
          {!escolha.length && !pendente && <p className="mt-2 text-xs text-muted-foreground">{livres.length ? "Marque pelo menos uma foto." : pedidoPosterior ? "Todas as posições estão em produção. Aguarde a entrega para pedi-las novamente." : "Todas as fotos deste carro já estão pagas."}</p>}
        </section>

        {pendente && igualAoPendente && <section aria-label="Pagamento por PIX" className="rounded-lg border border-primary bg-card p-4 text-center">
          <h2 className="font-display text-xl font-bold uppercase">Pagamento por PIX</h2>
          <p className="mt-1 text-sm text-muted-foreground">{pendente.quantidade} {pendente.quantidade === 1 ? "foto" : "fotos"}</p>
          <p className="font-display text-3xl font-bold">{formatarMoeda(pendente.total)}</p>
          {pendente.pix ? <>
            <div className="mx-auto mt-3 w-fit rounded-md bg-white p-3"><QRCodeSVG value={pendente.pix} size={200} /></div>
            <Button className="mt-3 w-full" disabled={!!pendente.informado_em || avisoPagamento.isPending || !!busy} onClick={() => avisoPagamento.mutate({ data: { id } })}>{pendente.informado_em ? "Pagamento informado · em conferência" : avisoPagamento.isPending ? "Informando…" : "Já paguei"}</Button>
            <p className="mt-3 text-xs text-muted-foreground">Abra o aplicativo do seu banco, escolha pagar com PIX e aponte a câmera para o código. O valor já vem definido.</p>
            <input readOnly aria-label="Código PIX copia e cola" value={pendente.pix} onFocus={(e) => e.currentTarget.select()} className="mt-3 w-full rounded-md border bg-muted/50 px-3 py-2 font-mono text-xs" />
            <Button className="mt-2 w-full" variant="outline" onClick={() => void copiar(pendente.pix ?? "")}><Copy size={16} />Copiar código PIX</Button>
          </> : <p role="status" className="mt-3 rounded-md border border-dashed p-3 text-sm text-muted-foreground">Pedido registrado. Toque em "Gerar QR Code do PIX" para criar o código de pagamento.</p>}
          {admin && <Button className="mt-3 w-full" disabled={!!busy} onClick={() => void baixa()}><Check size={16} />{busy === "baixa" ? "Confirmando…" : "Confirmar pagamento recebido"}</Button>}
        </section>}

        {admin && <section aria-label="Administração do pedido" className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-display text-xl font-bold uppercase">Administração</h2>
          {v.dono && <p className="text-sm text-muted-foreground">Pedido feito por <strong className="text-foreground">{v.dono}</strong></p>}
          <Responsavel atual={v.responsavel_id ?? ""} ocupado={!!busy} mudar={(usuarioId) => void rodar("responsavel", () => atribuir({ data: { id, usuarioId } }), "Responsável atualizado.")} />
          <Button asChild variant="outline" className="w-full"><Link to="/vistoria/$id" params={{ id }}>Enviar as fotos do carro<ArrowRight size={16} /></Link></Button>
        </section>}
      </aside>
    </div>
    {dialogo}
  </main>;
}

// Só administradores escolhem quem cuida do pedido.
function Responsavel({ atual, ocupado, mudar }: { atual: string; ocupado: boolean; mudar: (usuarioId: string | null) => void }) {
  const usuarios = useQuery(usuariosQuery());
  return <div className="space-y-1.5">
    <label htmlFor="responsavel" className="text-sm font-medium">Responsável pelo pedido</label>
    <select id="responsavel" className="field-select" value={atual} disabled={ocupado || !usuarios.data} onChange={(e) => mudar(e.target.value || null)}>
      <option value="">{usuarios.isError ? "Lista indisponível" : usuarios.data ? "Sem responsável" : "Carregando…"}</option>
      {usuarios.data?.map((u) => <option key={u.id} value={u.id}>{u.usuario}</option>)}
    </select>
  </div>;
}
