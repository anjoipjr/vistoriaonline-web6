# Integração MySQL externa

## Dois ambientes, um serviço
- No Lovable, `npm run build` preserva o servidor TanStack Start e chama o PHP externo por HTTPS. O Lovable não interpreta PHP.
- No computador do usuário, `npm run build` continua gerando a pasta `dist/` completa para upload, como antes. `npm run build:php` força apenas essa exportação.
- No Lovable, `VISTORIA_API_URL` aponta para `https://vistoriaautos.apipainel.com.br/api/index.php`.
- `VISTORIA_API_KEY` precisa conter a mesma chave privada no Lovable e no serviço PHP. Sem essa chave o acesso daqui permanece bloqueado; o site próprio continua usando sua sessão local.
- Alternativa simples: preencher a linha `define('VISTORIA_API_KEY', '');` no `conexao.php` **somente no servidor PHP**, com a chave copiada do formulário seguro do Lovable. Não salvar o valor no repositório. A linha vazia não substitui a configuração existente; dados do banco permanecem intactos. O Lovable não permite recuperar uma chave já salva: para copiar novamente, substituir pelo formulário seguro e usar o mesmo valor no servidor.
- Para configurar a chave no PHP sem alterar o código, definir `VISTORIA_API_KEY` no ambiente do servidor. Alternativamente, guardar a chave em um arquivo fora da pasta pública e definir `VISTORIA_ENV_FILE` no ambiente do PHP com o caminho absoluto desse arquivo. A versão empacotada não encontra automaticamente um arquivo acima da pasta pública; essa indicação explícita é obrigatória. Nunca colocar o arquivo de segredos na pasta pública.
- Após alterar código ou segredos, publicar as mudanças no Lovable e enviar a `dist/` atualizada ao servidor próprio. Não publicar o pacote PHP como site estático no Lovable.

`mysql.sql` é um script para MySQL 8.0+, não foi aplicado ao banco externo.
O aplicativo não usa mais os cadastros públicos antigos do Lovable Cloud.

Definir em Project Settings → Secrets:
- `VISTORIA_API_URL`: URL HTTPS do serviço externo, sem barra final.
- `VISTORIA_API_KEY`: chave privada do serviço (não a senha do MySQL).

O serviço deve validar as duas contas autorizadas com senha hash e limitar tentativas de login. Não existe inscrição pública.

## Contrato HTTPS
Todas as chamadas incluem `X-API-Key`. Chamadas privadas também incluem `Authorization: Bearer <sessionToken>`.
- `POST /auth/login` body `{ usuario, senha }` → `{ token }`; token opaco e revogável, validade máxima 8 horas.
- `GET /auth/me` → `{ usuario }`; valide sessão ativa e conta autorizada em cada chamada.
- `POST /auth/logout` revoga a sessão.
- `GET /vistorias?limit=100` → array de registros, limitado a contas autorizadas.
- `GET /vistorias/:id` → registro ou 404.
- `POST /vistorias` multipart `dados` (JSON) + `documento` (PDF) → `{ id }`.
- `PUT /vistorias/:id` JSON com os dados do veículo → registro atualizado; não altera documento ou fotos.
- `DELETE /vistorias/:id` → `{ ok: true }`; exclui o cadastro, as referências das fotos e seus arquivos, além do documento.
- `PUT /vistorias/:id/fotos/:posicao` multipart `foto` → `{ ok: true }`.

Registro: `{ id, placa, marca, modelo, ano, cor, chassi, km, cambio, retrovisor, vidros, observacoes, created_at, updated_at, fotos }`.
`fotos` é mapa da posição para `{ url, uploaded_at, updated_at }`. URLs privadas assinadas e curtas; nunca públicas.

## Regras obrigatórias no serviço
- Cadastro só é confirmado depois de validar e persistir PDF + veículo; fotos só podem ser anexadas a cadastro existente.
- Validar PDF (máximo 10MB), fotos JPEG/PNG/WebP (máximo 10MB), conteúdo real e posição permitida, KM inteiro não negativo.
- Quatro principais: diagonal-fe, diagonal-fd, diagonal-te, diagonal-td. Mais 21 adicionais opcionais.
- Percentual = fotos nas 25 posições / 25, 100% somente com todas; quatro principais completas não obriga adicionais.
- Datas em UTC geradas pelo servidor; actualizar vistoria e foto em cada envio.
- Substituição: enviar novo arquivo privado, gravar referência em transação com bloqueio de linha, enfileirar arquivo antigo para exclusão na mesma transação; após commit excluir antigo e remover item da fila. Se falhar gravação, excluir novo; se falhar exclusão, fila deve tentar novamente. Nunca apagar a foto anterior antes do commit.
- Executar limpeza periódica da fila e arquivos sem referência; exclusão de vistoria deve enfileirar suas mídias.
- Não retornar dados do proprietário do CRLV. Não registrar senhas nem tokens nos logs.
