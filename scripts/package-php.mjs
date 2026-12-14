import { readdir, readFile, mkdir, copyFile, writeFile, cp, stat, rename } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

// Monta a pasta pública do servidor: HTML estático, imagens locais e endpoints PHP.
// Nada aqui baixa da internet: as cópias estão em export/images desde a criação do asset.
const output = resolve('dist');
const images = resolve('export/images');

// Nginx costuma entregar .mjs como application/octet-stream e o navegador recusa o worker do PDF:
// renomeia todo .mjs gerado para .js e atualiza as referências.
const assetsDir = join(output, 'assets');
const assetFiles = await readdir(assetsDir);
const renames = assetFiles.filter((n) => n.endsWith('.mjs'));
for (const name of renames) await rename(join(assetsDir, name), join(assetsDir, name.replace(/\.mjs$/, '.js')));
if (renames.length) {
  for (const name of await readdir(assetsDir)) {
    if (!name.endsWith('.js') && !name.endsWith('.html')) continue;
    const file = join(assetsDir, name);
    let text = await readFile(file, 'utf8'); const before = text;
    for (const old of renames) text = text.split(old).join(old.replace(/\.mjs$/, '.js'));
    if (text !== before) await writeFile(file, text);
  }
}

for (const name of await readdir('src/assets')) {
  if (!name.endsWith('.asset.json')) continue;
  const asset = JSON.parse(await readFile(join('src/assets', name), 'utf8'));
  if (!asset.url.startsWith('/__l5e/assets-v1/')) throw new Error('Caminho de imagem inválido.');
  const source = join(images, asset.original_filename);
  const info = await stat(source).catch(() => null);
  if (!info || info.size === 0) throw new Error(`Falta a cópia local de ${asset.original_filename}.`);
  const target = resolve(output, '.' + asset.url);
  if (!target.startsWith(output + sep)) throw new Error('Caminho de exportação inválido.');
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
}

await mkdir(join(output, 'api'), { recursive: true });
await cp('external-php/public', join(output, 'api'), { recursive: true });
// Serviço privado dentro de dist, bloqueado para o navegador: bootstrap, regras, SQL e conexao.php.
const service = join(output, 'vistoriaautos-service');
await mkdir(join(service, 'uploads'), { recursive: true });
for (const file of ['bootstrap.php', 'positions.json', 'mysql.sql', 'install.php', 'test.php', 'cleanup.php']) await copyFile(join('external-php', file), join(service, file));
// Um conexao.php sem senha nunca vai para dist: enviado ao servidor, ele apagaria a configuração real e derrubaria o login.
const conexao = await readFile('conexao.php', 'utf8').catch(() => null);
const preenchido = (nome) => new RegExp(`define\\(\\s*['"]${nome}['"]\\s*,\\s*['"][^'"]+['"]`).test(conexao ?? '');
if (conexao !== null && preenchido('DB_PASS') && preenchido('VISTORIA_API_KEY')) await copyFile('conexao.php', join(service, 'conexao.php'));
else console.warn('\nATENÇÃO: conexao.php da raiz está ausente ou sem DB_PASS/VISTORIA_API_KEY. Ele NÃO foi copiado para dist; mantenha o conexao.php que já está no servidor.\n');
await writeFile(join(service, '.htaccess'), 'Require all denied\n');
await writeFile(join(service, 'uploads', '.htaccess'), 'Require all denied\n');
const endpoint = await readFile('external-php/public/index.php', 'utf8');
const require = "require dirname(__DIR__).'/bootstrap.php';";
if (!endpoint.includes(require)) throw new Error('Caminho do bootstrap mudou em external-php/public/index.php.');
await writeFile(join(output, 'api/index.php'), endpoint.replace(require, "require dirname(__DIR__).'/vistoriaautos-service/bootstrap.php';"));
await copyFile('export/apache.htaccess', join(output, '.htaccess'));
await copyFile('build.bat', join(output, 'build.bat'));
await writeFile(join(output, 'INSTALACAO.txt'), [
  'Envie TODO o conteúdo desta pasta dist (incluindo os arquivos .htaccess ocultos) para a pasta pública do domínio.',
  'PHP 8.2+ com pdo_mysql. Os endereços das telas usam # (ex.: /#/nova), sem regras de reescrita.',
  'SEGURANÇA NGINX: a configuração do domínio precisa negar acesso HTTP a /vistoriaautos-service/. Nginx ignora .htaccess.',
  'No bloco server, antes das regras genéricas PHP: location ^~ /vistoriaautos-service/ { return 404; }',
  'Não publique sem esse bloqueio: documentos, SQL e configuração do serviço são privados.',
  'Ao atualizar, preserve o conexao.php já configurado e a pasta uploads existente. Não substitua credenciais reais por uma configuração de outra cópia.',
  'Credenciais do banco: vistoriaautos-service/conexao.php (bloqueado para o navegador).',
  'Fotos e documentos ficam em vistoriaautos-service/uploads: dê permissão de escrita ao PHP e não apague essa pasta ao atualizar.',
  '',
].join('\n'));
console.log('dist pronto: site estático, api PHP e serviço privado.');
