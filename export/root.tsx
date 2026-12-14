import { createRootRouteWithContext, Outlet, Link, HeadContent } from '@tanstack/react-router';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Toaster } from '../src/components/ui/sonner';
import { AppHeader } from '../src/components/AppHeader';
import '../src/styles.css';
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ links: [{ rel: 'icon', href: '/favicon.svg' }, { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap' }] }),
  component: Root,
  notFoundComponent: () => <main className="mx-auto max-w-7xl p-8"><h1 className="text-2xl font-bold">Página não encontrada</h1><Link to="/" className="mt-4 block underline">Voltar ao início</Link></main>,
});
function Root() {
  const { queryClient } = Route.useRouteContext();
  return <QueryClientProvider client={queryClient}><HeadContent /><AppHeader /><Outlet /><Toaster /></QueryClientProvider>;
}
