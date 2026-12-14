import { session as verificarSessao } from "@/lib/external.functions";
import { ehAdmin } from "@/lib/vistorias";
import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { lazy, Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Check, Download, Eraser, MapPin, Smartphone, CalendarClock, Images, ChevronLeft } from "lucide-react";
import { vistoriaQuery } from "@/lib/vistorias";
import { lerFoto, enviarFoto } from "@/lib/external.functions";
import { POSICOES } from "@/lib/fotos";
import { CELULARES, horarios } from "@/lib/metadados";
import type { Local } from "@/lib/metadados-imagem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const MapaLocal = lazy(() => import("@/components/MapaLocal"));
export const Route = createFileRoute("/vistoria/$id_/metadados")({
  validateSearch: z.object({ foto: z.string().optional() }),
  head: () => ({ meta: [{ title: "Metadados das fotos — Vistoria Online" }, { name: "description", content: "Limpe e defina data, celular e localização das fotos do carro." }, { property: "og:title", content: "Metadados das fotos — Vistoria Online" }, { property: "og:description", content: "Limpeza e novos metadados para as fotos da vistoria." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ params }) => { const conta = await verificarSessao(); if (!conta) throw redirect({ to: "/" }); if (!ehAdmin(conta)) throw redirect({ to: "/pedido/$id", params: { id: params.id } }); },loader: ({ context, params }) => context.queryClient.ensureQueryData(vistoriaQuery(params.id)),
  component: Metadados,
  errorComponent: () => <main className="mx-auto max-w-3xl p-6"><p>Não foi possível abrir as fotos deste carro.</p></main>,
  notFoundComponent: () => <main className="mx-auto max-w-3xl p-6"><p>Carro não encontrado.</p></main>,
});

function Etapa({ n, titulo, icone, feito, bloqueado, children }: { n: number; titulo: string; icone: ReactNode; feito?: boolean; bloqueado?: boolean; children: ReactNode }) {
  return <section aria-label={titulo} className={`rounded-xl border bg-card p-5 ${bloqueado ? "pointer-events-none opacity-50" : ""}`}>
    <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><span className="flex size-7 items-center justify-center rounded-full bg-muted text-sm">{n}</span>{icone}{titulo}{feito && <span role="img" aria-label="Etapa concluída" className="flex size-5 items-center justify-center rounded-full bg-success text-success-foreground"><Check size={12} strokeWidth={3.5} /></span>}</h2>
    {children}</section>;
}
type Resultado = { key: string; titulo: string; horario: string; url: string; nome: string };

function Metadados() {
  const { id } = Route.useParams(); const { foto } = Route.useSearch(); const { data: v } = useSuspenseQuery(vistoriaQuery(id)); const ler = useServerFn(lerFoto); const subir = useServerFn(enviarFoto); const qc = useQueryClient();
  const enviadas = POSICOES.filter((p) => v.fotos[p.key]?.url);
  const inicial = enviadas.find((p) => p.key === foto) ?? enviadas[0];
  const [limpo, setLimpo] = useState<{ removidos: number } | null>(null);
  const [inicio, setInicio] = useState(""); const [celular, setCelular] = useState(""); const [usarGps, setUsarGps] = useState(false); const [local, setLocal] = useState<Local | null>(null);
  const [sel, setSel] = useState<string[]>(inicial ? [inicial.key] : []); const [busy, setBusy] = useState(""); const [resultados, setResultados] = useState<Resultado[]>([]);
  useEffect(() => () => resultados.forEach((r) => URL.revokeObjectURL(r.url)), [resultados]);
  const invalidar = () => setResultados([]);
  async function limparPrincipal() {
    if (!inicial) return; setBusy("limpar");
    try { const { contarMetadados, limpar } = await import("@/lib/metadados-imagem"); const { base64 } = await ler({ data: { id, posicao: inicial.key } }); const removidos = await contarMetadados(base64); await limpar(base64); setLimpo({ removidos }); invalidar(); toast.success("Metadados removidos."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível limpar."); } finally { setBusy(""); }
  }
  const aparelho = CELULARES.find((c) => c.id === celular);
  const pronto = !!limpo && !!inicio && !!aparelho && (!usarGps || !!local) && sel.length > 0;
  async function concluir() {
    if (!pronto || !aparelho) return; setBusy("concluir"); invalidar();
    try {
      const { limpar, gravar } = await import("@/lib/metadados-imagem");
      const ordem = POSICOES.filter((p) => sel.includes(p.key)); const horas = horarios(inicio, ordem.length); const lista: Resultado[] = [];
      for (const [i, p] of ordem.entries()) {
        const { base64 } = await ler({ data: { id, posicao: p.key } });
        const horario = horas[i] ?? horas[0] ?? "";
        const blob = await gravar(await limpar(base64), aparelho, horario, usarGps ? local : null, aparelho.iso[i % aparelho.iso.length] ?? 100);
        const nomeArq = `IMG_${horario.replace(/[: ]/g, "").slice(0, 8)}_${horario.replace(/[: ]/g, "").slice(8)}.jpg`;
        // A versão com metadados vira a atual: libera o download no link público e o botão verde.
        const form = new FormData(); form.set("id", id); form.set("posicao", p.key); form.set("metadados", "1"); form.set("foto", new File([blob], nomeArq, { type: "image/jpeg" }));
        await subir({ data: form });
        lista.push({ key: p.key, titulo: p.titulo, horario, url: URL.createObjectURL(blob), nome: nomeArq });
      }
      await qc.invalidateQueries({ queryKey: ["vistorias"] }); setResultados(lista); toast.success(lista.length === 1 ? "Metadados aplicados. Download liberado." : `Metadados aplicados em ${lista.length} fotos. Downloads liberados.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível aplicar os metadados."); } finally { setBusy(""); }
  }
  function baixarTodas() { resultados.forEach((r, i) => setTimeout(() => { const a = document.createElement("a"); a.href = r.url; a.download = r.nome; a.click(); }, i * 400)); }
  const fmt = (h: string) => { const [d, t] = h.split(" "); const [a, m, di] = (d ?? "").split(":"); return `${di}/${m}/${a} ${t}`; };

  if (!inicial) return <main className="mx-auto max-w-3xl p-6"><p>Este carro ainda não tem fotos enviadas.</p><Link to="/vistoria/$id" params={{ id }} className="underline">Voltar</Link></main>;
  return <main className="mx-auto w-full max-w-4xl space-y-4 p-4 pb-16 sm:p-6">
    <Link to="/vistoria/$id" params={{ id }} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft size={16} />Voltar para {v.placa}</Link>
    <header><h1 className="text-2xl font-bold">Metadados das fotos</h1><p className="text-sm text-muted-foreground">{v.placa} · {v.marca} {v.modelo}. Siga as etapas; o download fica disponível depois de concluir.</p></header>

    <Etapa n={1} titulo="Limpar metadados" icone={<Eraser size={18} />} feito={!!limpo}>
      <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]"><img src={v.fotos[inicial.key]?.url} alt={inicial.titulo} className="aspect-[3/2] w-full rounded-lg border object-cover" />
        <div className="min-w-0 space-y-3"><p className="font-medium">{inicial.titulo}</p><p className="text-sm text-muted-foreground">Remove todos os dados guardados no arquivo: aparelho, data original, localização e programas de edição.</p>
          {limpo ? <p className="text-sm font-medium text-success">Foto limpa · {limpo.removidos} {limpo.removidos === 1 ? "campo removido" : "campos removidos"}.</p> : <Button onClick={limparPrincipal} disabled={!!busy}><Eraser size={16} />{busy === "limpar" ? "Limpando…" : "Limpar metadados"}</Button>}</div></div>
    </Etapa>

    <Etapa n={2} titulo="Data e hora das fotos" icone={<CalendarClock size={18} />} feito={!!inicio} bloqueado={!limpo}>
      <label className="block max-w-xs text-sm font-medium">Quando as fotos foram tiradas<Input className="mt-1" type="datetime-local" aria-label="Data e hora das fotos" value={inicio} onChange={(e) => { setInicio(e.target.value); invalidar(); }} /></label>
      <p className="mt-2 text-xs text-muted-foreground">A primeira foto recebe este horário; cada foto seguinte fica de 30 segundos a 2 minutos depois da anterior, com intervalos variados.</p>
    </Etapa>

    <Etapa n={3} titulo="Celular usado" icone={<Smartphone size={18} />} feito={!!aparelho} bloqueado={!limpo}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Celular usado">{CELULARES.map((c) => <button key={c.id} type="button" role="radio" aria-checked={celular === c.id} onClick={() => { setCelular(c.id); invalidar(); }} className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${celular === c.id ? "border-primary bg-primary/15 font-semibold" : "hover:bg-muted"}`}>{c.nome}<span className="block text-xs font-normal text-muted-foreground">{c.make} {c.model}</span></button>)}</div>
    </Etapa>

    <Etapa n={4} titulo="Localização (opcional)" icone={<MapPin size={18} />} feito={usarGps && !!local} bloqueado={!limpo}>
      <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={usarGps} onChange={(e) => { setUsarGps(e.target.checked); invalidar(); }} />Incluir o local onde as fotos foram tiradas</label>
      {usarGps && <Suspense fallback={<p className="text-sm text-muted-foreground">Abrindo mapa…</p>}><MapaLocal valor={local} mudar={(l) => { setLocal(l); invalidar(); }} /></Suspense>}
    </Etapa>

    <Etapa n={5} titulo="Fotos que recebem os metadados" icone={<Images size={18} />} feito={sel.length > 0} bloqueado={!limpo}>
      <div className="mb-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => { setSel(enviadas.map((p) => p.key)); invalidar(); }}>Selecionar todas</Button><Button size="sm" variant="outline" onClick={() => { setSel([inicial.key]); invalidar(); }}>Só esta foto</Button></div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{enviadas.map((p) => { const on = sel.includes(p.key); return <li key={p.key}><label className={`block cursor-pointer overflow-hidden rounded-lg border ${on ? "border-primary ring-2 ring-primary" : ""}`}><img src={v.fotos[p.key]?.url} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" /><span className="flex items-center gap-2 p-2 text-xs font-medium"><input type="checkbox" aria-label={p.titulo} className="size-4 accent-[var(--primary)]" checked={on} onChange={() => { setSel(on ? sel.filter((k) => k !== p.key) : [...sel, p.key]); invalidar(); }} />{p.titulo}</span></label></li>; })}</ul>
      <p className="mt-2 text-xs text-muted-foreground">{sel.length} {sel.length === 1 ? "foto selecionada" : "fotos selecionadas"}.</p>
    </Etapa>

    <div className="rounded-xl border bg-card p-5">
      <Button className="w-full sm:w-auto" size="lg" disabled={!pronto || !!busy} onClick={concluir}><Check size={18} />{busy === "concluir" ? "Aplicando…" : "Concluir Metadados"}</Button>
      {!pronto && <p className="mt-2 text-xs text-muted-foreground">Limpe a foto, informe data e hora, escolha o celular{usarGps ? ", marque o local" : ""} e selecione ao menos uma foto.</p>}
      {resultados.length > 0 && <div className="mt-4 space-y-2"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Fotos prontas</h2>{resultados.length > 1 && <Button size="sm" onClick={baixarTodas}><Download size={16} />Baixar todas</Button>}</div>
        <ul className="divide-y rounded-lg border">{resultados.map((r) => <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-sm"><span className="min-w-0"><strong className="block truncate">{r.titulo}</strong><span className="text-xs text-muted-foreground">{fmt(r.horario)} · {aparelho?.nome}{usarGps && local ? " · com localização" : ""}</span></span><Button asChild size="sm" variant="outline"><a href={r.url} download={r.nome} aria-label={`Baixar ${r.titulo}`}><Download size={16} />Baixar</a></Button></li>)}</ul></div>}
    </div>
  </main>;
}
