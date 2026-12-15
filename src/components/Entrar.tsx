import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import frota from "@/assets/frota-login.asset.json";
import { toast } from "sonner";
import { login, cadastrarConta } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CampoSenha } from "@/components/CampoSenha";

const CHAVE_EMAIL = "vistoria-email-salvo";

// Entrada no sistema: usada na página inicial e antes de um novo pedido. Quem se cadastra aqui só entra depois da aprovação do administrador.
export function Entrar({ aviso }: { aviso?: string }) {
  const [email, setEmail] = useState(""); const [senha, setSenha] = useState(""); const [busy, setBusy] = useState(false);
  const [novo, setNovo] = useState(false); const [lembrar, setLembrar] = useState(false); const [enviado, setEnviado] = useState(false);
  const entrar = useServerFn(login); const cadastrar = useServerFn(cadastrarConta); const router = useRouter(); const qc = useQueryClient();
  // O e-mail salvo fica só neste aparelho; a senha é guardada pelo próprio navegador.
  useEffect(() => { try { const salvo = localStorage.getItem(CHAVE_EMAIL); if (salvo) { setEmail(salvo); setLembrar(true); } } catch { /* armazenamento indisponível */ } }, []);
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (novo) {
        await cadastrar({ data: { email, senha } }); setSenha(""); setNovo(false); setEnviado(true);
        return;
      }
      await entrar({ data: { email, senha } }); setSenha("");
      try { if (lembrar) localStorage.setItem(CHAVE_EMAIL, email.trim().toLowerCase()); else localStorage.removeItem(CHAVE_EMAIL); } catch { /* armazenamento indisponível */ }
      await qc.invalidateQueries({ queryKey: ["sessao"] }); await router.invalidate();
    } catch (e) { toast.error(e instanceof Error ? e.message : novo ? "Não foi possível cadastrar." : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }
  return <main className="relative isolate flex min-h-svh items-center justify-center overflow-hidden px-4 py-8">
    <img src={frota.url} alt="Frota com carros de diferentes tipos reunidos" width={1792} height={1008} fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
    <div className="login-backdrop absolute inset-0 -z-10" />
    <section aria-label="Acesso à Vistoria Online" className="login-panel w-[82%] max-w-[20rem] rounded-2xl border border-border/80 bg-card/85 p-5 backdrop-blur-xl sm:w-full sm:max-w-sm sm:p-6">
        <div className="mb-5 flex justify-center"><Logo /></div>
        <h1 className="sr-only">{novo ? "Cadastre-se" : "Entrar"}</h1>
        {aviso && <p className="mt-4 rounded-lg bg-accent p-3 text-sm text-accent-foreground">{aviso}</p>}
        {enviado && <p role="status" className="mt-4 rounded-lg bg-accent p-3 text-sm text-accent-foreground">Cadastro enviado. Você poderá entrar assim que o administrador aprovar.</p>}
        <form onSubmit={enviar} className="mt-5 space-y-4">
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" name="email" type="email" maxLength={254} placeholder="seu@email.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="senha">Senha</Label><CampoSenha id="senha" name="senha" placeholder={novo ? "Crie uma senha (mínimo 6)" : "Sua senha"} {...(novo ? { minLength: 6 } : {})} maxLength={128} autoComplete={novo ? "new-password" : "current-password"} required value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
          {!novo && <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" className="size-4 accent-primary" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />Salvar meus dados neste aparelho</label>}
          <Button className="w-full" size="lg" disabled={busy}>{busy ? "Aguarde…" : novo ? "Cadastrar" : "Entrar"}<ArrowRight size={17} /></Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">{novo ? "Já tem conta?" : "Não tem conta?"} <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => { setNovo(!novo); setEnviado(false); setSenha(""); }}>{novo ? "Entrar" : "Cadastre-se"}</button></p>
      </section>
  </main>;
}
