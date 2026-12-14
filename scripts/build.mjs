import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { buildSteps, isLovableBuild } from './build-target.mjs';

// Run Vite through Node rather than a shell/.cmd so Windows uses the same steps.
for (const [tool, args] of buildSteps(process.env)) {
  const script = tool === 'vite' ? resolve('node_modules/vite/bin/vite.js') : args[0];
  const params = tool === 'vite' ? args : args.slice(1);
  const result = spawnSync(process.execPath, [script, ...params], { stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log(isLovableBuild(process.env)
  ? 'Publicação Lovable preservada: funções do servidor e aplicação, sem exportação PHP.'
  : 'Pacote PHP pronto em dist/ para enviar ao servidor próprio.');