<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Keep photo positions and completion rules in src/lib/fotos.ts so all screens use the same rules.
- Read CRLV PDFs only in the browser through a dynamic pdfjs import to avoid server runtime incompatibilities.
- Use authenticated HTTPS server functions for external MySQL access; never place database credentials in browser code or silently fall back to public Cloud records.
- Validate the external session on every private endpoint and store its opaque token only in an HttpOnly cookie; an unavailable external service must fail closed.
- Photos and documents are versioned (never replaced): uploads add a version; only an explicit delete of one version removes its file, after commit, via the durable cleanup queue. Existing MySQL schemas are upgraded by ensureSchema() in bootstrap.php.
- Store image media as asset pointers, and derive the favicon from the chosen logo.
- `npm run build` must also produce the complete Apache/PHP package in dist/ (static app, api/, private vistoriaautos-service/); the user deploys by uploading dist only.
- Compare file paths in build plugins/scripts with normalized forward slashes; the user builds on Windows.
- The static export must work on Nginx without rewrite rules: call PHP as /api/index.php?r=<route> and use hash history, because the production host ignores .htaccess.
- Dispatch builds using the Lovable environment markers: keep TanStack server/client output intact on Lovable, and generate the complete PHP dist locally; static export must never overwrite the cloud deployment.
- Validate service JSON responses through the shared response reader in both transports so unexecuted PHP and upstream diagnostics are never exposed as raw parser errors.
- Allow a nonempty API-key constant in the private PHP connection file, with environment configuration retained as fallback; keep actual shared-secret values out of repository edits.
- Use shared Secure, HttpOnly, SameSite=None, Partitioned session-cookie options for setting and deleting external sessions so embedded previews work without weakening Start CSRF protection.

- Name each local copy in export/images exactly as its asset pointer's original_filename; the PHP packaging step looks it up by that name and fails the build otherwise.
- Show the CRLV preview as an image of page 1 rendered with pdfjs from bytes returned by `lerDocumento` (both transports); the native PDF viewer is blocked in embedded previews and the PHP file route sends no CORS headers.
- Keep the top bar (back, logo, menu, sign-out) in src/components/AppHeader.tsx, rendered by both src/routes/__root.tsx and export/root.tsx, so the Lovable and PHP builds share one header.
- Read the API address and key for the Lovable transport from the root conexao.php through src/lib/conexao.server.ts (loaded inside handlers), with environment values only as fallback; remixes reset project secrets to placeholders.
- Keep money values as decimal strings ("85000.00") between screens and the PHP service, and format/parse them only through src/lib/moeda.ts, so every screen shows the same currency format.

- Public links are per car (`vistorias.link_publico`, 48-hex token) and read-only via `/publico/<token>`; `publicRecord()` strips the plate photo, history and older CRLVs so shared pages never leak them.
- Public-link creation and revocation use the existing administrative car-access gate, not order history; legacy cars must support generating a fresh token after revocation.
- Confirm destructive actions with `useConfirmar()` from src/components/Confirmar.tsx, never `window.confirm`, so every alert matches the theme; photo deletion instead confirms in the version pickers (src/components/ExcluirVersoes.tsx per photo, ApagarVersoes.tsx for all photos), which carries the same irreversible warning.
- Photo metadata is rewritten only in the browser (src/lib/metadados-imagem.ts, piexifjs, output JPEG); photos reach it via `lerFoto` in both transports, and the timing/device rules live in src/lib/metadados.ts.

- Photo pricing lives in src/lib/precos.ts and is mirrored by precoFoto()/tipoFoto() in external-php/bootstrap.php; both use the existence of a prior paid/finalized order (pedidoInfo().andamento), not existing photos, to classify subsequent orders. Editing a pending order remains the same order. PHP always computes charges so browser input cannot set a price.
- Orders are one pending `pedidos` row per car; a position counts as paid when it has a photo or belongs to a paid order (`pedidoInfo()`), and screens show that with src/components/SeloPago.tsx.
- Access is decided once in index.php before the car routes: owners read their cars, non-admins may only create the photo order, admins also reach client-owned cars and cars they are responsible for; a missing `admin` flag from an older service means admin so the UI keeps working before the PHP is redeployed.
- PIX charges go through gerarPix() in bootstrap.php as static BR Codes only; the administrator manually confirms payment, which starts the delivery deadline.
- Entrar.tsx offers sign-in and public sign-up; a signed-up account stays `usuarios.aprovado=0` and cannot log in until an administrator approves it on /usuarios (PHP enforces this at login and on every session). Initialize the first administrator with the private CLI installer.


- Keep the external PHP session as the only authentication provider in Start middleware; unused Cloud authentication must not block loading.
- AndamentoPedido.tsx presents service stages separately from the owner-only analysis field; both transports call the same PHP actions.
- Use Logo.tsx and favicon.svg for the shared Vistoria Online identity across both targets.

- Keep the soft green palette in styles.css tokens; the signed-out login is a minimal compact card with the logo inside the card over the fleet background photo, and no top bar (AppHeader renders only with a session or on public links).
