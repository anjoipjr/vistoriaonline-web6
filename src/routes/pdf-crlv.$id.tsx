import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { FileText, CheckCircle2 } from "lucide-react";
import { obterCrlv } from "@/lib/external.functions";
import { CAMPOS_CRLV, GRUPOS_CRLV } from "@/lib/crlv-campos";
import { Button } from "@/components/ui/button";
const reviewQuery = (id: string) => queryOptions({ queryKey: ["crlv-importacao", id], queryFn: () => obterCrlv({ data: { id } }) });
export const Route = createFileRoute("/pdf-crlv/$id")({
  loader: ({ context, params }) => { if (!/^[a-f0-9-]{36}$/.test(params.id)) throw notFound(); return context.queryClient.ensureQueryData(reviewQuery(params.id)); },
  component: Revisao,
  errorComponent: () => <main className="p-8"><p>Não foi possível abrir o documento salvo.</p><Link to="/pdf-crlv">Voltar ao PDF CRLV</Link></main>,
  notFoundComponent: () => <main className="p-8"><p>Documento não encontrado.</p><Link to="/pdf-crlv">Voltar ao PDF CRLV</Link></main>,
});
function Revisao() {
  const { id } = Route.useParams(); const { data: doc } = useSuspenseQuery(reviewQuery(id));
  return <main className="mx-auto max-w-7xl px-4 py-8">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-muted-foreground">PDF CRLV · etapa 2</p><h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Dados do documento</h1><p className="mt-2 break-all text-sm text-muted-foreground">{doc.nome_arquivo}</p></div><Button asChild variant="outline"><Link to="/pdf-crlv"><FileText size={16} />Importar outro PDF</Link></Button></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="rounded-xl border bg-card p-5 sm:p-6"><div className="flex items-center gap-2 text-success"><CheckCircle2 size={20} /><strong>Documento salvo</strong></div><h2 className="mt-4 text-2xl font-bold">{doc.campos['placa'] || "CRLV digital"}</h2><p className="mt-1 font-medium">{doc.campos['marca_modelo_versao']}</p><p className="mt-4 text-sm text-muted-foreground">Confira os 41 campos abaixo com o documento original. Campos sem conteúdo ficam indicados como “Não informado”; os asteriscos são mantidos.</p></section>
      <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">QR Code original</h2>{doc.qr_imagem ? <img src={doc.qr_imagem} alt="QR Code original do CRLV" className="mx-auto mt-4 aspect-square w-48 max-w-full bg-background object-contain" width={192} height={192} /> : <p className="mt-4 text-sm text-muted-foreground">Não foi possível extrair o QR Code deste documento. O original continua salvo no PDF.</p>}<p className="mt-3 text-xs text-muted-foreground">Código preservado do PDF, sem recriação. Valide pelo aplicativo oficial Vio.</p></section>
    </div>
    <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">{GRUPOS_CRLV.map(grupo => <section key={grupo} className="overflow-hidden rounded-xl border bg-card"><h2 className="border-b bg-muted/40 px-5 py-4 text-lg font-semibold">{grupo}</h2><dl className="grid gap-4 p-5 sm:grid-cols-2">{CAMPOS_CRLV.filter(c => c.grupo === grupo).map(c => <div key={c.key} className={`min-w-0 rounded-lg border bg-background p-3 ${c.longo ? "sm:col-span-2" : ""}`}><dt className="text-xs text-muted-foreground">{c.rotulo}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold" data-testid={`campo-${c.key}`}>{doc.campos[c.key] || "Não informado"}</dd></div>)}</dl></section>)}</div>
  </main>;
}
