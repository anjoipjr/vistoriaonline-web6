// Exportação adicional para Apache/PHP, sem substituir o preview TanStack Start.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { dirname, resolve } from 'node:path';
const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));
// No Windows o Vite usa C:/... e o Node devolve C:\...: compare sempre com barras normais.
const slash = (value: string) => value.replace(/\\/g, '/');
const withoutExtension = (value: string) => slash(value).replace(/\?.*$/, '').replace(/\.tsx?$/, '').toLowerCase();
const externalFunctions = withoutExtension(path('./src/lib/external.functions.ts'));

// O bundle estático não pode carregar código de servidor: as chamadas do app
// apontam para o serviço PHP e os pacotes de servidor ficam de fora.
function isExternalFunctions(id: string, importer?: string) {
  if (id === '@/lib/external.functions' || id === '@@/lib/external.functions') return true;
  if (withoutExtension(id) === externalFunctions) return true;
  if (id.startsWith('.')) return withoutExtension(resolve(dirname(importer ?? ''), id)) === externalFunctions;
  return false;
}

export default defineConfig({
  root: path('./export'),
  publicDir: path('./public'),
  plugins: [{
    name: 'php-export-boundaries', enforce: 'pre',
    resolveId(id, importer) {
      if (id === '@tanstack/react-start') return path('./export/start-adapter.ts');
      if (id === '@tanstack/react-start/server') return path('./export/stubs/start-server-core.ts');
      if (id === '@tanstack/start-server-core' || id.startsWith('@tanstack/start-server-core/')) return path('./export/stubs/start-server-core.ts');
      if (isExternalFunctions(id, importer)) return path('./export/api.ts');
      if (importer && slash(importer).endsWith('/src/routeTree.gen.ts') && id === './routes/__root') return path('./export/root.tsx');
      return null;
    },
  }, react(), tailwindcss()],
  resolve: { alias: { '@': path('./src') } },
  build: { outDir: path('./dist'), emptyOutDir: true },
});
