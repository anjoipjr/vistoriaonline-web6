import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, LoaderCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { importarCrlv, listarCrlv } from "@/lib/external.functions";
import { lerPdfCompleto } from "@/lib/pdf-crlv";
const importsQuery = () => queryOptions({ queryKey: ["crlv-importacoes"], queryFn: () => listarCrlv() });
export const Route = createFileRoute("/pdf-crlv/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(importsQuery()),
  component: Importar,
  errorComponent: () => <main className="p-8"><p>Não foi possível carregar seus documentos. Atualize o serviço PHP e tente novamente.</p><Link to="/">Voltar ao início</Link></main>,
  notFoundComponent: () => <main className="p-8">Página não encontrada.</main>,
});
function Importar() {
  const navigate = useNavigate(); const qc = useQueryClient(); const save = useServerFn(importarCrlv); const { data: imports } = useSuspenseQuery(importsQuery());
  const upload = useMutation({
    mutationFn: async (file: File) => { const parsed = await lerPdfCompleto(file); const form = new FormData(); form.set("documento", file); form.set("campos", JSON.stringify(parsed.campos)); form.set("qr_imagem", parsed.qr_imagem); form.set("qr_texto", parsed.qr_texto); return save({ data: form }); },
    onSuccess: async result => { await qc.invalidateQueries({ queryKey: ["crlv-importacoes"] }); await navigate({ to: "/pdf-crlv/$id", params: { id: result.id } }); },
    onError: error => toast.error(error instanceof Error ? error.message : "Não foi possível importar o documento."),
  });
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
    <p className="text-sm text-muted-foreground">Ferramentas · documentos</p><h1 className="mt-1 font-display text-4xl font-bold">PDF CRLV</h1>
    <p className="mt-3 max-w-2xl text-muted-foreground">Importe o documento digital para conferir todos os dados e o QR Code original em uma nova tela.</p>
    <section className="mt-8 rounded-xl border bg-card p-5 sm:p-8">
      <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-primary/10 font-bold text-primary">1</span><div><h2 className="text-xl font-semibold">Importar documento</h2><p className="text-sm text-muted-foreground">A revisão dos dados aparece na próxima etapa.</p></div></div>
      <label className={`mt-6 flex min-h-56 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed bg-background p-6 text-center ${upload.isPending ? "opacity-70" : "cursor-pointer hover:border-primary"}`} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file && !upload.isPending) upload.mutate(file); }}>
        {upload.isPending ? <LoaderCircle size={40} className="animate-spin text-primary" /> : <FileText size={40} className="text-primary" />}
        <span className="font-semibold">{upload.isPending ? "Lendo e salvando CRLV…" : "Importar CRLV digital (PDF)"}</span><span className="text-sm text-muted-foreground">Toque para selecionar ou arraste o arquivo · até 10 MB</span>
        <input type="file" accept="application/pdf" className="sr-only" aria-label="Enviar CRLV digital" disabled={upload.isPending} onChange={e => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ""; }} />
      </label>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck size={18} className="shrink-0" />O PDF e os dados ficam salvos na sua conta. Valores com * são preservados como aparecem no documento.</p>
    </section>
    {imports.length > 0 && <section className="mt-8"><h2 className="text-xl font-semibold">Documentos importados</h2><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{imports.map(i => <Link key={i.id} to="/pdf-crlv/$id" params={{ id: i.id }} className="flex min-w-0 items-center gap-3 rounded-lg border bg-card p-4 hover:border-primary"><FileText className="shrink-0 text-primary" /><div className="min-w-0 flex-1"><strong className="block">{i.placa || "CRLV"}</strong><span className="block truncate text-sm text-muted-foreground">{i.nome_arquivo}</span></div><ArrowRight size={18} /></Link>)}</div></section>}
  </main>;
}
