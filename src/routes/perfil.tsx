import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { UserRound } from "lucide-react";
import { session, alterarSenha } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { CampoSenha } from "@/components/CampoSenha";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/perfil")({
  head: () => ({ meta: [{ title: "Perfil — Vistoria Online" }, { name: "description", content: "Dados da sua conta e troca de senha." }, { property: "og:title", content: "Perfil — Vistoria Online" }, { property: "og:description", content: "Dados da sua conta e troca de senha." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  loader: () => session(),
  component: Perfil,
  errorComponent: () => <main className="p-8"><p>Não foi possível abrir o perfil. Verifique a conexão.</p><Link to="/" className="mt-4 block underline">Voltar ao início</Link></main>,
  notFoundComponent: () => <main className="p-8"><p>Página não encontrada.</p></main>,
});
function Perfil() {
  const conta = Route.useLoaderData(); const trocar = useServerFn(alterarSenha);
  const [atual, setAtual] = useState(""); const [nova, setNova] = useState(""); const [repetir, setRepetir] = useState(""); const [busy, setBusy] = useState(false);
  if (!conta) return <main className="mx-auto max-w-md px-5 py-16"><p>Faça login para ver o seu perfil.</p><Link to="/" className="mt-4 block underline">Ir para o acesso</Link></main>;
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (nova.length < 6) { toast.error("A nova senha deve ter pelo menos 6 caracteres."); return; }
    if (nova !== repetir) { toast.error("As duas senhas novas não são iguais."); return; }
    setBusy(true);
    try { await trocar({ data: { atual, nova } }); setAtual(""); setNova(""); setRepetir(""); toast.success("Senha alterada."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível alterar a senha."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-md px-5 py-10">
    <UserRound className="mb-4 text-primary" size={32} />
    <h1 className="font-display text-4xl font-bold uppercase">Perfil</h1>
    <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border"><div className="bg-card px-4 py-3"><dt className="text-xs uppercase tracking-wide text-muted-foreground">E-mail</dt><dd className="truncate font-medium">{conta.email || conta.usuario}</dd></div><div className="bg-card px-4 py-3"><dt className="text-xs uppercase tracking-wide text-muted-foreground">Tipo de conta</dt><dd className="font-medium">{conta.admin === false ? "Cliente" : "Administrador"}</dd></div></dl>
    <form onSubmit={enviar} className="mt-8 space-y-5"><h2 className="font-display text-2xl font-bold">Alterar senha</h2>
      <div className="space-y-2"><Label htmlFor="senha-atual">Senha atual</Label><CampoSenha id="senha-atual" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="senha-nova">Nova senha</Label><CampoSenha id="senha-nova" autoComplete="new-password" required minLength={6} value={nova} onChange={(e) => setNova(e.target.value)} /><p className="text-xs text-muted-foreground">Pelo menos 6 caracteres.</p></div>
      <div className="space-y-2"><Label htmlFor="senha-repetir">Repita a nova senha</Label><CampoSenha id="senha-repetir" autoComplete="new-password" required minLength={6} value={repetir} onChange={(e) => setRepetir(e.target.value)} /></div>
      <Button size="lg" className="w-full" disabled={busy}>{busy ? "Salvando…" : "Salvar nova senha"}</Button>
    </form>
  </main>;
}
