import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Download, FileText, Plus } from "lucide-react";
import { SeloPago } from "@/components/SeloPago";
import { obterPublico, lerDocumentoPublico } from "@/lib/external.functions";
import { dataHora } from "@/lib/vistorias";
import { primeiraPaginaComoImagem } from "@/lib/crlv";
import { deBase64 } from "@/lib/base64";
import { formatarMoeda } from "@/lib/moeda";
import { POSICOES, PRINCIPAIS, DESTAQUE, adicionaisAtivas, progressoPrincipais, progressoAdicionais, statusFotos } from "@/lib/fotos";
import { Button } from "@/components/ui/button";

const publicoQuery = (token: string) => queryOptions({ queryKey: ["publico", token], queryFn: () => obterPublico({ data: { token } }) });
export const Route = createFileRoute("/publico/$token")({
  head: () => ({ meta: [{ title: "Vistoria do carro — Vistoria Online" }, { name: "description", content: "Fotos, documento e andamento da vistoria do carro." }, { property: "og:title", content: "Vistoria do carro — Vistoria Online" }, { property: "og:description", content: "Fotos, documento e andamento da vistoria do carro." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(publicoQuery(params.token)),
  component: Publico,
  errorComponent: () => <main className="mx-auto max-w-xl px-4 py-16 text-center"><h1 className="font-display text-2xl font-bold">Link indisponível</h1><p className="mt-2 text-muted-foreground">Este link público não existe mais ou foi desativado pelo dono do carro.</p></main>,
  notFoundComponent: () => <main className="p-8"><p>Link não encontrado.</p></main>,
});
const km = (v: unknown) => v == null || v === "" ? "" : Number.isFinite(Number(v)) ? `${Number(v).toLocaleString("pt-BR")} km` : String(v);
const baixar = (url: string) => url + (url.includes("?") ? "&" : "?") + "download=1";
function Barra({ rotulo, texto, valor, escurecer }: { rotulo: string; texto: string; valor: number; escurecer?: boolean }) {
  const cor = escurecer ? `color-mix(in oklch, var(--success-strong) ${valor}%, var(--success))` : "var(--success)";
  return <div><div className="mb-1 flex justify-between gap-4 text-sm"><span>{rotulo}</span><strong>{texto}</strong></div><div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={rotulo} aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${valor}%`, background: cor }} /></div></div>;
}
function Publico() {
  const { token } = Route.useParams();
  const { data: v } = useSuspenseQuery(publicoQuery(token));
  const ocultas = v.ocultas ?? [];
  const ativas = adicionaisAtivas(v.fotos, ocultas);
  const pPrin = progressoPrincipais(v.fotos); const pAdic = progressoAdicionais(v.fotos, ocultas);
  const nPrin = PRINCIPAIS.filter((k) => v.fotos[k]).length; const nAdic = ativas.filter((k) => v.fotos[k]).length;
  const doc = v.documentos?.[0]?.url ?? v.documento_url;
  const grupo = (titulo: string, chaves: string[]) => {
    const lista = POSICOES.filter((p) => chaves.includes(p.key) && !DESTAQUE.includes(p.key) && v.fotos[p.key]);
    return <section aria-label={titulo}><h2 className="mb-3 font-display text-xl font-bold">{titulo}</h2>{lista.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">{lista.map((p) => { const f = v.fotos[p.key]; if (!f) return null; return <figure key={p.key} className="overflow-hidden rounded-lg border bg-card"><div className="relative"><a href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt={p.titulo} loading="lazy" className="aspect-[3/2] w-full object-cover" /></a><SeloPago className="absolute left-2 top-2 shadow-xs" /></div><figcaption className="flex items-center gap-2 p-3"><span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground"><Check size={12} strokeWidth={3.5} /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{p.titulo}</p><p className="text-xs text-muted-foreground">{dataHora(f.uploaded_at)}</p></div>{f.metadados && <Button asChild size="icon" variant="outline" className="ml-auto shrink-0" title="Baixar foto"><a href={baixar(f.url)} download aria-label={`Baixar ${p.titulo}`}><Download size={16} /></a></Button>}</figcaption></figure>; })}</div> : <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Nenhuma foto enviada ainda.</p>}</section>;
  };
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-5 sm:py-8">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card px-4 py-3"><p className="min-w-0 text-sm text-muted-foreground">Quer uma vistoria como esta para o seu carro?</p><Button asChild><Link to="/nova"><Plus size={18} />Novo pedido</Link></Button></div>
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Carro" className="rounded-lg border bg-card p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3"><div className="min-w-0"><p className="text-xs uppercase tracking-wide text-muted-foreground">Vistoria</p><h1 className="font-display text-4xl font-bold leading-none">{v.placa}</h1><p className="mt-2 font-semibold">{v.marca} {v.modelo}</p><p className="text-sm text-muted-foreground">{[v.ano, v.cor].filter(Boolean).join(" · ")}</p></div>
          <dl aria-label="Valores" className="flex flex-wrap gap-2">{([["Valor de venda", v.valor_venda, true], ["Tabela FIPE", v.valor_fipe, false]] as const).map(([r, val, d]) => <div key={r} className={`rounded-lg border px-3 py-1.5 ${d ? "border-primary bg-primary/15" : "bg-muted/60"}`}><dt className="text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground">{r}</dt><dd className="whitespace-nowrap text-base font-bold">{formatarMoeda(val) || "—"}</dd></div>)}</dl></div>
          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-3">{([["KM total", km(v.km)], ["Câmbio", v.cambio], ["Retrovisor", v.retrovisor], ["Vidros", v.vidros]] as const).map(([k, val]) => <div key={k} className="min-w-0 bg-card px-3 py-2"><dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="font-medium">{val || "—"}</dd></div>)}</dl>
          {v.observacoes && <p className="mt-3 text-sm">{v.observacoes}</p>}
          <p className="mt-3 text-xs text-muted-foreground">Última atualização: {dataHora(v.updated_at)}</p>
        </section>
        <section aria-label="Andamento das fotos" className="space-y-3 rounded-lg border bg-card p-4 sm:p-5"><p className="text-sm font-semibold">{statusFotos(v.fotos)}</p><Barra rotulo="Principais" texto={`${pPrin}% · ${nPrin}/${PRINCIPAIS.length} fotos`} valor={pPrin} />{ativas.length > 0 && <Barra rotulo="Adicionais" texto={`${100 + pAdic}% de 200% · ${nAdic}/${ativas.length} fotos`} valor={pAdic} escurecer />}</section>
      </div>
      <aside className="flex flex-col overflow-hidden rounded-lg border bg-card md:self-start"><div className="flex items-center gap-2 border-b px-3 py-2 text-sm font-semibold"><FileText size={16} className="text-primary" />CRLV</div>{doc ? <><PreviaPublica token={token} /><div className="p-3"><Button asChild variant="outline" size="sm" className="w-full"><a href={baixar(doc)} download><Download size={16} />Baixar CRLV</a></Button></div></> : <p className="p-4 text-sm text-muted-foreground">Nenhum CRLV enviado.</p>}</aside>
    </div>
    {grupo("Fotos principais", PRINCIPAIS)}
    {grupo("Fotos adicionais", ativas)}
  </main>;
}
function PreviaPublica({ token }: { token: string }) {
  const ler = useServerFn(lerDocumentoPublico);
  const previa = useQuery({ queryKey: ["previa-publica", token], staleTime: Infinity, retry: 1, queryFn: async () => primeiraPaginaComoImagem(deBase64((await ler({ data: { token } })).base64)) });
  if (previa.data) return <img src={previa.data} alt="Prévia do CRLV" className="mx-auto block h-auto w-full max-w-60 bg-white md:max-w-none" />;
  return <p role="status" className="mx-auto aspect-[210/297] w-full max-w-60 bg-muted p-4 text-xs text-muted-foreground md:max-w-none">{previa.isError ? "Não foi possível mostrar a prévia. Use o download." : "Carregando prévia…"}</p>;
}
