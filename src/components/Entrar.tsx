import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { login } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CampoSenha } from "@/components/CampoSenha";

// Entrada no sistema: usada na página inicial e antes de um novo pedido. Contas novas são criadas só por administradores.
export function Entrar({ aviso }: { aviso?: string }) {
  const [email, setEmail] = useState(""); const [senha, setSenha] = useState(""); const [busy, setBusy] = useState(false);
  const entrar = useServerFn(login); const router = useRouter(); const qc = useQueryClient();
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await entrar({ data: { email, senha } }); setSenha("");
      await qc.invalidateQueries({ queryKey: ["sessao"] }); await router.invalidate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }
  return <main className="relative flex min-h-svh items-center justify-center bg-background px-4 py-8">
    <div className="absolute right-4 top-4 sm:right-6 sm:top-5"><Logo /></div>
    <section aria-label="Acesso à Vistoria Online" className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Entrar</h1>
        {aviso && <p className="mt-4 rounded-lg bg-accent p-3 text-sm text-accent-foreground">{aviso}</p>}
        <form onSubmit={enviar} className="mt-5 space-y-4">
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" maxLength={254} placeholder="seu@email.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="senha">Senha</Label><CampoSenha id="senha" placeholder="Sua senha" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
          <Button className="w-full" size="lg" disabled={busy}>{busy ? "Aguarde…" : "Entrar"}<ArrowRight size={17} /></Button>
        </form>
        <p className="mt-4 text-center text-xs text-muted-foreground">Sem acesso? Peça sua conta ao administrador.</p>
      </section>
  </main>;
}
