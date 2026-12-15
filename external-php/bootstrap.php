<?php
declare(strict_types=1);
// Nunca instalar este arquivo ou .env na pasta pública.
function config(string $name): string {
    static $values = null;
    if ($values === null) {
        $values = [];
        $file = getenv('VISTORIA_ENV_FILE') ?: dirname(__DIR__) . '/private/vistoriaautos.env';
        if (is_file($file)) {
            foreach (file($file, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
                $line = trim($line);
                if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
                [$key, $value] = explode('=', $line, 2);
                $values[trim($key)] = trim(trim($value), "\"'");
            }
        }
    }
    static $map = ['MYSQL_HOST'=>'DB_HOST','MYSQL_DATABASE'=>'DB_NAME','MYSQL_USER'=>'DB_USER','MYSQL_PASSWORD'=>'DB_PASS','MYSQL_PORT'=>'DB_PORT'];
    foreach ([__DIR__ . '/conexao.php', dirname(__DIR__) . '/conexao.php', dirname(__DIR__, 2) . '/conexao.php'] as $c) { if (!defined('DB_HOST') && is_file($c)) require_once $c; }
    if (isset($map[$name]) && defined($map[$name])) return (string)constant($map[$name]);
    // Permite configurar a integração no conexao.php privado, sem exigir .env.
    if ($name === 'VISTORIA_API_KEY' && defined('VISTORIA_API_KEY') && constant('VISTORIA_API_KEY') !== '') return (string)constant('VISTORIA_API_KEY');
    // Dados do ApiPainel (PIX) também podem ficar no conexao.php privado.
    if (str_starts_with($name, 'APIPAINEL_') && defined($name) && constant($name) !== '') return (string)constant($name);
    return (string)(getenv($name) ?: ($values[$name] ?? ''));
}
function db(): PDO {
    static $pdo;
    if ($pdo instanceof PDO) return $pdo;
    foreach (['MYSQL_HOST','MYSQL_DATABASE','MYSQL_USER','MYSQL_PASSWORD'] as $name) {
        if (config($name) === '') throw new RuntimeException('Configuração privada incompleta.');
    }
    $options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
    if (config('MYSQL_SSL_CA') !== '') {
        $options[PDO::MYSQL_ATTR_SSL_CA] = config('MYSQL_SSL_CA');
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }
    $pdo = new PDO('mysql:host='.config('MYSQL_HOST').';port='.(config('MYSQL_PORT') ?: '3306').';dbname='.config('MYSQL_DATABASE').';charset=utf8mb4', config('MYSQL_USER'), config('MYSQL_PASSWORD'), $options);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}
function sql(string $query, array $params = []): PDOStatement {
    $stmt = db()->prepare($query); $stmt->execute($params); return $stmt;
}
function uuid(): string {
    $bytes = random_bytes(16); $bytes[6] = chr((ord($bytes[6]) & 15) | 64); $bytes[8] = chr((ord($bytes[8]) & 63) | 128);
    $hex = bin2hex($bytes); return substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
}
function positions(): array {
    return json_decode(file_get_contents(__DIR__.'/positions.json'), true, 512, JSON_THROW_ON_ERROR);
}
function storage(): string {
    // Padrão: pasta uploads ao lado deste arquivo, bloqueada pelo .htaccess do serviço.
    $dir = config('STORAGE_DIR') ?: __DIR__ . '/uploads';
    if (!str_starts_with($dir, '/')) throw new RuntimeException('Defina uma pasta privada absoluta para as mídias.');
    $public = realpath(__DIR__.'/public'); $actual = realpath($dir);
    if ($public && $actual && ($actual === $public || str_starts_with($actual, $public.'/'))) throw new RuntimeException('Mídias não podem ficar na pasta pública.');
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('Não foi possível criar a pasta privada.');
    return rtrim($dir, '/');
}
function validKm(string $value): bool { return $value === '' || (preg_match('/^\d{1,15}$/D', $value) === 1); }
function validMoney(string $value): bool { return $value === '' || (preg_match('/^\d{1,10}(\.\d{1,2})?$/D', $value) === 1); }
// Contas: o administrador cuida de tudo e cria as contas; o cliente pede, paga e acompanha.
const TIPOS_CONTA = ['admin', 'cliente'];
// Preço de cada foto do pedido, em reais: principal 300, adicional 250 e qualquer foto em pedidos posteriores 299.
// A quantidade não muda o valor.
const PRECOS_FOTO = ['principal'=>300.0, 'adicional'=>250.0, 'atualizacao'=>299.0];
function precoFoto(string $tipo): float { return PRECOS_FOTO[$tipo] ?? PRECOS_FOTO['principal']; }
// O histórico de pedidos, não a existência da foto, determina a cobrança de atualização.
function tipoFoto(string $posicao, bool $pedidoPosterior): string {
    if ($pedidoPosterior) return 'atualizacao';
    return in_array($posicao, positions()['main'], true) ? 'principal' : 'adicional';
}
// Controle do próprio cliente depois que o pedido é finalizado e o link é liberado.
const ANALISES = ['pre_analise', 'em_analise', 'aprovado'];
// Prazo de entrega das fotos, contado a partir da confirmação do pagamento.
const PRAZO_ENTREGA_HORAS = 24;
// Validade do link público: 24 horas por padrão, até 7 dias a critério do administrador.
function diasLink(mixed $dias): int { return is_int($dias) && $dias >= 1 && $dias <= 7 ? $dias : 1; }
// Chave PIX que recebe os pagamentos (chave aleatória; não é segredo). PIX_CHAVE, PIX_NOME e PIX_CIDADE no ambiente privado trocam os dados.
const PIX_CHAVE_PADRAO = '7d016c11-a58b-46d5-b9c2-a5d0d48de791';
function pixCrc(string $texto): string {
    $crc = 0xFFFF;
    for ($i = 0, $n = strlen($texto); $i < $n; $i++) {
        $crc ^= ord($texto[$i]) << 8;
        for ($b = 0; $b < 8; $b++) $crc = ($crc & 0x8000) ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
    }
    return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
}
// Código "copia e cola" do PIX (padrão do Banco Central) com chave e valor fixos; o identificador do pedido vai junto.
function pixEstatico(string $chave, string $valor, string $referencia): string {
    $campo = fn(string $id, string $v): string => $id.str_pad((string)strlen($v), 2, '0', STR_PAD_LEFT).$v;
    $limpo = fn(string $v, int $max): string => substr(preg_replace('/[^A-Z0-9 ]/', '', strtoupper($v)) ?: 'VISTORIA', 0, $max);
    $txid = substr(preg_replace('/[^A-Za-z0-9]/', '', $referencia) ?: 'PEDIDO', 0, 25);
    $corpo = $campo('00', '01').$campo('26', $campo('00', 'br.gov.bcb.pix').$campo('01', $chave)).$campo('52', '0000').$campo('53', '986')
        .$campo('54', number_format((float)$valor, 2, '.', '')).$campo('58', 'BR').$campo('59', $limpo(config('PIX_NOME') ?: 'VISTORIA ONLINE', 25))
        .$campo('60', $limpo(config('PIX_CIDADE') ?: 'CUIABA', 15)).$campo('62', $campo('05', $txid)).'6304';
    return $corpo.pixCrc($corpo);
}
// PIX estático: nunca chama um provedor externo; o administrador confere o recebimento.
function gerarPix(array $pedido): ?array {
    $chave = config('PIX_CHAVE') ?: PIX_CHAVE_PADRAO;
    return $chave === '' ? null : ['pix'=>pixEstatico($chave, (string)$pedido['valor'], (string)$pedido['referencia']), 'referencia'=>substr((string)$pedido['referencia'], 0, 100)];
}
// v9: administradores, responsável por carro e pedidos de fotos com cobrança.
function ensurePedidos(): void {
    $flag = storage().'/.schema-v9';
    if (is_file($flag)) return;
    $col = fn(string $t, string $c): bool => (bool)sql('SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=? LIMIT 1', [$t, $c])->fetch();
    // A conta mais antiga vira administradora; as demais começam como clientes.
    if (!$col('usuarios', 'admin')) { db()->exec('ALTER TABLE usuarios ADD COLUMN admin TINYINT(1) NOT NULL DEFAULT 0'); db()->exec('UPDATE usuarios SET admin=1 ORDER BY created_at LIMIT 1'); }
    if (!$col('vistorias', 'responsavel_id')) db()->exec('ALTER TABLE vistorias ADD COLUMN responsavel_id CHAR(36) NULL');
    db()->exec("CREATE TABLE IF NOT EXISTS pedidos (
        id CHAR(36) PRIMARY KEY, vistoria_id CHAR(36) NOT NULL, fotos TEXT NOT NULL,
        quantidade INT UNSIGNED NOT NULL, valor_unitario DECIMAL(10,2) NOT NULL, total DECIMAL(12,2) NOT NULL,
        status ENUM('pendente','pago') NOT NULL DEFAULT 'pendente', pix_copia_cola TEXT NULL, referencia VARCHAR(100) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, pago_em TIMESTAMP NULL,
        CONSTRAINT fk_pedido_vistoria FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE,
        INDEX idx_pedido_vistoria (vistoria_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    file_put_contents($flag, 'ok');
}
// v10: tipos de conta (admin, cliente, representante), validade do link público e etapas do pedido.
function ensureEtapas(): void {
    $flag = storage().'/.schema-v10';
    if (is_file($flag)) return;
    $col = fn(string $t, string $c): bool => (bool)sql('SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=? LIMIT 1', [$t, $c])->fetch();
    if (!$col('usuarios', 'tipo')) { db()->exec("ALTER TABLE usuarios ADD COLUMN tipo VARCHAR(20) NOT NULL DEFAULT 'cliente'"); db()->exec("UPDATE usuarios SET tipo='admin' WHERE admin=1"); }
    // Links que já existiam passam a valer 24 horas a partir desta atualização.
    if (!$col('vistorias', 'link_expira_em')) { db()->exec('ALTER TABLE vistorias ADD COLUMN link_expira_em DATETIME NULL'); db()->exec('UPDATE vistorias SET link_expira_em=UTC_TIMESTAMP() + INTERVAL 24 HOUR WHERE link_publico IS NOT NULL'); }
    if (!$col('pedidos', 'informado_em')) db()->exec("ALTER TABLE pedidos MODIFY status ENUM('pendente','pago','finalizado') NOT NULL DEFAULT 'pendente', ADD COLUMN informado_em TIMESTAMP NULL, ADD COLUMN finalizado_em TIMESTAMP NULL");
    file_put_contents($flag, 'ok');
}
// v11: itens do pedido com o preço de cada foto, análise do cliente e fim do tipo "representante".
function ensureAnalise(): void {
    $flag = storage().'/.schema-v11';
    if (is_file($flag)) return;
    $col = fn(string $t, string $c): bool => (bool)sql('SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=? LIMIT 1', [$t, $c])->fetch();
    if (!$col('pedidos', 'itens')) db()->exec('ALTER TABLE pedidos ADD COLUMN itens TEXT NULL');
    if (!$col('vistorias', 'analise')) { db()->exec('ALTER TABLE vistorias ADD COLUMN analise VARCHAR(20) NULL'); db()->exec("UPDATE vistorias v SET analise='pre_analise' WHERE EXISTS (SELECT 1 FROM pedidos p WHERE p.vistoria_id=v.id AND p.status='finalizado')"); }
    db()->exec("UPDATE usuarios SET tipo='cliente',admin=0 WHERE tipo NOT IN ('admin','cliente')");
    file_put_contents($flag, 'ok');
}
// v12: cadastro feito na tela de entrada espera a aprovação do administrador; contas que já existiam continuam liberadas.
function ensureAprovacao(): void {
    $flag = storage().'/.schema-v12';
    if (is_file($flag)) return;
    $has = sql("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='usuarios' AND column_name='aprovado' LIMIT 1")->fetch();
    if (!$has) db()->exec('ALTER TABLE usuarios ADD COLUMN aprovado TINYINT(1) NOT NULL DEFAULT 1');
    file_put_contents($flag, 'ok');
}
function statusFor(array $keys): string {
    // Fotos em destaque (placa) têm histórico, mas não contam para o andamento.
    $p = positions(); $contam = array_diff($p['all'], $p['extra'] ?? []); $keys = array_intersect(array_unique($keys), $contam);
    if (count($keys) === count($contam)) return 'concluida';
    if (!$keys) return 'aguardando_fotos';
    return array_diff($p['main'], $keys) ? 'em_andamento' : 'principais_completas';
}
// Atualiza bancos já instalados: várias fotos por posição e histórico de documentos.
function ensureSchema(): void {
    $flag = storage().'/.schema-v2';
    if (is_file($flag)) return;
    db()->exec("CREATE TABLE IF NOT EXISTS vistoria_documentos (id CHAR(36) PRIMARY KEY, vistoria_id CHAR(36) NOT NULL, arquivo_path VARCHAR(500) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT fk_doc_vistoria FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE, INDEX idx_doc_vistoria (vistoria_id, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $has = fn(string $name): bool => (bool)sql('SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND index_name=? LIMIT 1', ['vistoria_fotos', $name])->fetch();
    if (!$has('idx_foto_posicao')) db()->exec('ALTER TABLE vistoria_fotos ADD INDEX idx_foto_posicao (vistoria_id, posicao_chave, uploaded_at)');
    if ($has('uq_foto_posicao')) db()->exec('ALTER TABLE vistoria_fotos DROP INDEX uq_foto_posicao');
    db()->exec('INSERT INTO vistoria_documentos (id,vistoria_id,arquivo_path,created_at) SELECT UUID(),v.id,v.documento_path,v.created_at FROM vistorias v WHERE v.documento_path<>\'\' AND NOT EXISTS (SELECT 1 FROM vistoria_documentos d WHERE d.vistoria_id=v.id)');
    file_put_contents($flag, 'ok');
}
// v3: modelos adicionais que o usuário escondeu em cada carro.
function ensureOcultas(): void {
    $flag = storage().'/.schema-v3';
    if (is_file($flag)) return;
    $has = sql("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vistorias' AND column_name='ocultas' LIMIT 1")->fetch();
    if (!$has) db()->exec('ALTER TABLE vistorias ADD COLUMN ocultas TEXT NULL');
    file_put_contents($flag, 'ok');
}
// v4: valor de tabela FIPE e valor de venda de cada carro.
function ensureValores(): void {
    $flag = storage().'/.schema-v4';
    if (is_file($flag)) return;
    foreach (['valor_fipe','valor_venda'] as $col) {
        $has = sql("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vistorias' AND column_name=? LIMIT 1", [$col])->fetch();
        if (!$has) db()->exec('ALTER TABLE vistorias ADD COLUMN '.$col.' DECIMAL(12,2) NULL');
    }
    file_put_contents($flag, 'ok');
}
// v6: link público (somente leitura) por carro; o código secreto do endereço identifica o carro.
function ensureLinkPublico(): void {
    $flag = storage().'/.schema-v6';
    if (is_file($flag)) return;
    $has = sql("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vistorias' AND column_name='link_publico' LIMIT 1")->fetch();
    if (!$has) db()->exec('ALTER TABLE vistorias ADD COLUMN link_publico CHAR(48) NULL, ADD UNIQUE KEY uq_vistoria_link (link_publico)');
    file_put_contents($flag, 'ok');
}
// v7: marca as versões de foto geradas com metadados novos (liberam download no link público).
function ensureMetadados(): void {
    $flag = storage().'/.schema-v7';
    if (is_file($flag)) return;
    $has = sql("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vistoria_fotos' AND column_name='com_metadados' LIMIT 1")->fetch();
    if (!$has) db()->exec('ALTER TABLE vistoria_fotos ADD COLUMN com_metadados TINYINT(1) NOT NULL DEFAULT 0');
    file_put_contents($flag, 'ok');
}
// Carro como aparece no link público: só a foto mais recente de cada posição, sem a placa
// em destaque, sem histórico e apenas com o CRLV atual.
function publicRecord(array $record): array {
    $extra = positions()['extra'] ?? []; $fotos = new stdClass();
    foreach ((array)($record['fotos'] ?? []) as $k => $foto) { if (!in_array($k, $extra, true)) $fotos->$k = $foto; }
    $record['fotos'] = $fotos; unset($record['historico']);
    $record['documentos'] = array_slice(array_values($record['documentos'] ?? []), 0, 1);
    $record['renavam'] = null; unset($record['link_publico'], $record['pedido'], $record['responsavel_id'], $record['responsavel'], $record['dono'], $record['analise']);
    return $record;
}
function cleanFiles(): void {
    $rows = sql('SELECT id, arquivo_path FROM limpeza_arquivos WHERE created_at < UTC_TIMESTAMP() - INTERVAL 1 HOUR ORDER BY id LIMIT 100')->fetchAll();
    foreach ($rows as $row) {
        $path = $row['arquivo_path'];
        if (!preg_match('/^[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/D', $path)) continue;
        $referenced = sql('SELECT id FROM vistorias WHERE documento_path=? UNION ALL SELECT id FROM vistoria_fotos WHERE arquivo_path=? UNION ALL SELECT id FROM vistoria_documentos WHERE arquivo_path=? UNION ALL SELECT id FROM crlv_importacoes WHERE arquivo_path=? LIMIT 1', [$path, $path, $path, $path])->fetch();
        if ($referenced) continue;
        $file = storage().'/'.$path;
        if (!is_file($file) || unlink($file)) sql('DELETE FROM limpeza_arquivos WHERE id=?', [$row['id']]);
        else sql('UPDATE limpeza_arquivos SET tentativas=tentativas+1 WHERE id=?', [$row['id']]);
    }
}

// Complete CRLV imports are separate from inspection records and remain account-private.
function ensureCrlv(): void {
    $flag = storage().'/.schema-v8';
    if (is_file($flag)) return;
    db()->exec("CREATE TABLE IF NOT EXISTS crlv_importacoes (
        id CHAR(36) PRIMARY KEY, usuario_id CHAR(36) NOT NULL,
        campos JSON NOT NULL, qr_imagem MEDIUMTEXT NOT NULL, qr_texto TEXT NOT NULL,
        nome_arquivo VARCHAR(255) NOT NULL, arquivo_path VARCHAR(500) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_crlv_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
        INDEX idx_crlv_usuario_data (usuario_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    file_put_contents($flag, 'ok');
}

const CRLV_FIELDS = ["uf","renavam","placa","exercicio","ano_fabricacao","ano_modelo","numero_crv","codigo_seguranca_cla","cat","marca_modelo_versao","especie_tipo","placa_anterior_uf","chassi","cor_predominante","combustivel","categoria","capacidade","potencia_cilindrada","peso_bruto_total","motor","cmt","eixos","lotacao","carroceria","nome","cpf_cnpj","local","data","assinatura","emissao","dpvat_cat_tarif","dpvat_data_quitacao","dpvat_pagamento","dpvat_repasse_fns","dpvat_custo_bilhete","dpvat_custo_efetivo","dpvat_repasse_denatran","dpvat_iof","dpvat_total","observacoes","informacoes_seguro"];

// O e-mail de acesso fica na coluna usuario. Confere o banco a cada requisição: se faltar
// algo (banco importado ou restaurado), refaz as atualizações mesmo que as marcas antigas existam.
function ensureBanco(): void {
    $tem=[]; $tamanho=0;
    foreach (sql("SELECT table_name AS t,column_name AS c,character_maximum_length AS n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name IN ('usuarios','vistorias','vistoria_fotos','vistoria_documentos','pedidos','crlv_importacoes')")->fetchAll() as $r) {
        $tem[$r['t'].'.'.$r['c']]=true; if ($r['t']==='usuarios' && $r['c']==='usuario') $tamanho=(int)$r['n'];
    }
    foreach (BANCO_EXIGIDO as $c) if (!isset($tem[$c])) {
        foreach (glob(storage().'/.schema-v*') ?: [] as $f) @unlink($f);
        ensureSchema(); ensureOcultas(); ensureValores(); ensureLinkPublico(); ensureMetadados(); ensureCrlv(); ensurePedidos(); ensureEtapas(); ensureAnalise(); ensureAprovacao();
        break;
    }
    if ($tamanho>0 && $tamanho<254) db()->exec('ALTER TABLE usuarios MODIFY usuario VARCHAR(254) NOT NULL');
    // Versão anterior guardava o e-mail em outra coluna: passa para usuario e remove a coluna.
    if (isset($tem['usuarios.email'])) {
        db()->exec("UPDATE IGNORE usuarios SET usuario=LOWER(email) WHERE email IS NOT NULL AND email<>''");
        if (!sql("SELECT 1 FROM usuarios WHERE email IS NOT NULL AND email<>'' AND usuario<>LOWER(email) LIMIT 1")->fetch()) db()->exec('ALTER TABLE usuarios DROP COLUMN email');
    }
}
const BANCO_EXIGIDO = ['usuarios.admin','usuarios.tipo','usuarios.aprovado','vistorias.ocultas','vistorias.valor_fipe','vistorias.valor_venda','vistorias.link_publico','vistorias.responsavel_id','vistorias.link_expira_em','vistorias.analise','vistoria_fotos.com_metadados','vistoria_documentos.arquivo_path','pedidos.informado_em','pedidos.itens','crlv_importacoes.campos'];
function emailValido(string $email): bool { return strlen($email)<=254 && filter_var($email,FILTER_VALIDATE_EMAIL)!==false; }
