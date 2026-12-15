import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { session, criarConta, mudarTipoConta, redefinirSenhaConta, definirEmailConta, decidirCadastro } from "@/lib/external.functions";
import { contasQuery, ehAdmin } from "@/lib/vistorias";
import { CampoSenha } from "@/components/CampoSenha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirmar } from "@/components/Confirmar";
export const Route = createFileRoute("/usuarios")({
  head: () => ({ meta: [{ title: "Usuários — Vistoria Online" }, { name: "description", content: "Gestão administrativa das contas de clientes." }, { property: "og:title", content: "Usuários — Vistoria Online" }, { property: "og:description", content: "Cadastro e gestão de contas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async () => { const conta = await session(); if (!ehAdmin(conta)) throw redirect({ to: "/" }); return { conta }; },
  loader: ({ context }) => context.queryClient.ensureQueryData(contasQuery()), component: Usuarios,
  errorComponent: () => <main className="p-8">Não foi possível carregar as contas. Confira sua sessão e atualize o serviço PHP.<Link to="/" className="block underline">Voltar ao início</Link></main>,
  notFoundComponent: () => <main className="p-8">Página não encontrada.</main>,
});
function Usuarios() {
  const { data: contas } = useSuspenseQuery(contasQuery()); const { conta } = Route.useRouteContext(); const qc = useQueryClient();
  const emailFn = useServerFn(definirEmailConta); const criar = useServerFn(criarConta); const tipo = useServerFn(mudarTipoConta); const senhaFn = useServerFn(redefinirSenhaConta); const decidirFn = useServerFn(decidirCadastro);
  const [usuario, setUsuario] = useState(""); const [senha, setSenha] = useState(""); const [perfil, setPerfil] = useState<"admin" | "cliente">("cliente");
  const [selecionado, setSelecionado] = useState(""); const [novaSenha, setNovaSenha] = useState(""); const { confirmar, dialogo } = useConfirmar();
  const atualizar = async () => { await qc.invalidateQueries({ queryKey: ["contas"] }); await qc.invalidateQueries({ queryKey: ["usuarios"] }); };
  const erro = (e: Error) => toast.error(e.message);
  const emailMutation = useMutation({ mutationFn: emailFn, onSuccess: atualizar, onError: erro });
  const cadastro = useMutation({ mutationFn: criar, onSuccess: async () => { setUsuario(""); setSenha(""); await atualizar(); toast.success("Conta criada."); }, onError: erro });
  const decidir = useMutation({ mutationFn: (v: { id: string; aprovar: boolean }) => decidirFn({ data: v }), onSuccess: async (_r, v) => { await atualizar(); toast.success(v.aprovar ? "Cadastro aprovado. A pessoa já pode entrar." : "Cadastro recusado."); }, onError: erro });
  const mudar = useMutation({ mutationFn: tipo, onSuccess: atualizar, onError: erro });
  const reset = useMutation({ mutationFn: senhaFn, onSuccess: () => { setSelecionado(""); setNovaSenha(""); toast.success("Senha redefinida. As sessões anteriores foram encerradas."); }, onError: erro });
  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8"><h1 className="text-3xl font-bold">Usuários</h1><p className="text-muted-foreground">Quem se cadastra na tela de entrada aparece aqui aguardando aprovação e só entra depois que você aprovar.</p>
    <form className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); cadastro.mutate({ data: { email: usuario, senha, tipo: perfil } }); }}>
      <div className="space-y-2"><Label htmlFor="novo-usuario">E-mail da nova conta</Label><Input id="novo-usuario" required type="email" maxLength={254} value={usuario} onChange={e => setUsuario(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="nova-senha">Senha inicial</Label><CampoSenha id="nova-senha" required minLength={6} maxLength={128} autoComplete="new-password" value={senha} onChange={e => setSenha(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="perfil-conta">Perfil</Label><select id="perfil-conta" className="field-select" value={perfil} onChange={e => setPerfil(e.target.value as "admin" | "cliente")}><option value="cliente">Cliente</option><option value="admin">Administrador</option></select></div><Button className="self-end" disabled={cadastro.isPending}>{cadastro.isPending ? "Criando…" : "Criar usuário"}</Button>
    </form>
    <ul className="space-y-3">{contas.map(u => <li key={u.id} className="space-y-3 rounded-lg border bg-card p-4">{u.aprovado === false && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-accent p-3 text-sm text-accent-foreground"><span className="font-semibold">Aguardando aprovação</span><div className="flex flex-wrap gap-2"><Button disabled={decidir.isPending} onClick={() => decidir.mutate({ id: u.id, aprovar: true })}>Aprovar {u.usuario}</Button><Button variant="outline" disabled={decidir.isPending} onClick={async () => { if (await confirmar({ titulo: "Recusar cadastro?", texto: `O cadastro de ${u.usuario} será apagado.`, confirmar: "Recusar" })) decidir.mutate({ id: u.id, aprovar: false }); }}>Recusar</Button></div></div>}<div className="flex flex-wrap items-center justify-between gap-3"><strong>{u.email || u.usuario}</strong><div className="flex flex-wrap gap-2"><select aria-label={`Perfil de ${u.usuario}`} className="field-select w-auto" value={u.tipo} disabled={u.usuario === conta?.usuario || u.aprovado === false || mudar.isPending} onChange={async e => { const valor = e.target.value as "admin" | "cliente"; if (await confirmar({ titulo: "Alterar perfil?", texto: `Alterar as permissões de ${u.usuario}?`, confirmar: "Alterar", irreversivel: false })) mudar.mutate({ data: { id: u.id, tipo: valor } }); }}><option value="cliente">Cliente</option><option value="admin">Administrador</option></select><Button variant="outline" onClick={() => { setSelecionado(u.id); setNovaSenha(""); }}>Redefinir senha de {u.usuario}</Button></div></div><form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); const form = new FormData(e.currentTarget); emailMutation.mutate({ data: { id: u.id, email: String(form.get("email")) } }); }}><div className="min-w-0 flex-1 space-y-2"><Label htmlFor={`email-${u.id}`}>E-mail de acesso</Label><Input id={`email-${u.id}`} name="email" type="email" required maxLength={254} defaultValue={u.email || ""} /></div><Button variant="outline" disabled={emailMutation.isPending}>Salvar e-mail</Button></form>{selecionado === u.id && <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); reset.mutate({ data: { id: u.id, senha: novaSenha } }); }}><CampoSenha aria-label={`Nova senha de ${u.usuario}`} required minLength={6} maxLength={128} autoComplete="new-password" value={novaSenha} onChange={e => setNovaSenha(e.target.value)} /><Button disabled={reset.isPending}>Salvar nova senha</Button><Button type="button" variant="outline" onClick={() => { setSelecionado(""); setNovaSenha(""); }}>Cancelar</Button></form>}</li>)}</ul>{dialogo}
  </main>;
}
