import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { session } from "@/lib/external.functions";
export const Route = createFileRoute("/pdf-crlv")({
  beforeLoad: async () => { if (!await session()) throw redirect({ to: "/" }); },
  head: () => ({ meta: [{ title: "PDF CRLV — Vistoria Online" }, { name: "description", content: "Importe e confira todos os dados do CRLV digital e o QR Code original." }, { property: "og:title", content: "PDF CRLV — Vistoria Online" }, { property: "og:description", content: "Leitura completa do documento do veículo." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: () => <Outlet />,
  errorComponent: () => <main className="mx-auto max-w-7xl p-8"><h1 className="text-xl font-bold">Não foi possível abrir o PDF CRLV</h1><p>Verifique sua sessão e a conexão com o servidor.</p><Link to="/" className="mt-4 block underline">Voltar ao acesso</Link></main>,
  notFoundComponent: () => <main className="p-8">Documento não encontrado.</main>,
});
