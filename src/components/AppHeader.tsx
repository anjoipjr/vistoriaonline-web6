import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Car, LogOut, Menu, Plus, FileText, UserRound } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useQuery } from "@tanstack/react-query";
import { sessaoQuery, ehAdmin } from "@/lib/vistorias";
import { logout } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// Barra do topo: voltar à esquerda (fora da lista), logo no centro e menu à direita (com sessão).
export function AppHeader() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const naLista = pathname === "/";
  // Link público: só a logo, sem voltar e sem menu.
  const publico = pathname.startsWith("/publico/");
  const sessao = useQuery({ ...sessaoQuery(), enabled: !publico });
  const logado = !publico && !!sessao.data;
  const admin = ehAdmin(sessao.data);
  const sair = useServerFn(logout);
  const qc = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();
  async function encerrar() {
    await qc.cancelQueries();
    qc.clear();
    try { await sair(); } finally { await navigate({ to: "/" }); await router.invalidate(); }
  }
  // Sem sessão não há barra: a tela de entrada mostra a logo no canto superior direito.
  if (!publico && !logado) return null;
  return (
    <header className="border-b bg-card">
      <div className="mx-auto grid max-w-7xl grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 px-4 py-2 sm:py-3">
        {naLista || publico ? <span /> : (
          <Button asChild variant="outline" size="icon" className="size-10">
            <Link to="/" aria-label="Voltar para carros cadastrados" title="Voltar"><ArrowLeft size={20} /></Link>
          </Button>
        )}
        {publico ? <span className="mx-auto min-w-0" aria-label="Vistoria Online"><Logo /></span> : <Link to="/" aria-label="Vistoria Online" className="mx-auto min-w-0"><Logo /></Link>}
        {logado ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="size-10" aria-label="Abrir menu"><Menu size={20} /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild className="py-2.5"><Link to="/"><Car size={16} />Carros cadastrados</Link></DropdownMenuItem>
              <DropdownMenuItem asChild className="py-2.5"><Link to="/nova"><Plus size={16} />Novo carro</Link></DropdownMenuItem>
              <DropdownMenuItem asChild className="py-2.5"><Link to="/pdf-crlv"><FileText size={16} />PDF CRLV</Link></DropdownMenuItem>
              {admin && <DropdownMenuItem asChild className="py-2.5"><Link to="/usuarios"><UserRound size={16} />Usuários</Link></DropdownMenuItem>}
              <DropdownMenuItem asChild className="py-2.5"><Link to="/perfil"><UserRound size={16} />Perfil</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="py-2.5" onSelect={() => void encerrar()}><LogOut size={16} />Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : <span />}
      </div>
    </header>
  );
}
