<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
function fail(int $code, string $message): never { http_response_code($code); header('Content-Type: application/json'); echo json_encode(['error'=>$message]); exit; }
function reply(mixed $value): never { header('Content-Type: application/json; charset=utf-8'); echo json_encode($value, JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR); exit; }
function body(): array {
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) fail(413,'Dados excedem o limite.');
    $data = json_decode(file_get_contents('php://input') ?: '{}', true);
    if (!is_array($data)) fail(400,'Dados inválidos.'); return $data;
}
function field(array $data, string $name, int $max, bool $required = false): string {
    $value = $data[$name] ?? ''; if (!is_string($value) || mb_strlen($value) > $max || ($required && trim($value)==='')) fail(400,'Campo inválido: '.$name);
    return trim($value);
}
function saveFile(string $name, bool $photo): string {
    $file = $_FILES[$name] ?? null;
    if (!$file || $file['error'] !== UPLOAD_ERR_OK || $file['size'] <= 0 || $file['size'] > 10485760 || !is_uploaded_file($file['tmp_name'])) fail(400,'Envie um arquivo válido de até 10 MB.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $types = $photo ? ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'] : ['application/pdf'=>'pdf'];
    if (!isset($types[$mime])) fail(400,'Tipo de arquivo não permitido.');
    if ($photo && getimagesize($file['tmp_name']) === false) fail(400,'Imagem inválida.');
    if (!$photo && file_get_contents($file['tmp_name'], false, null, 0, 5) !== '%PDF-') fail(400,'PDF inválido.');
    $path = uuid().'.'.$types[$mime];
    // Fila durável antes da escrita: um processo interrompido não deixa mídia sem rastreamento.
    sql('INSERT INTO limpeza_arquivos (arquivo_path) VALUES (?)', [$path]);
    if (!move_uploaded_file($file['tmp_name'], storage().'/'.$path)) throw new RuntimeException('Falha ao guardar arquivo.');
    chmod(storage().'/'.$path,0600); return $path;
}
function signedUrl(string $id, string $kind = 'files'): string {
    $expiry = time()+300; $sig = hash_hmac('sha256', ($kind==='files'?'':$kind.':').$id.'|'.$expiry, (string)$GLOBALS['key']);
    // Chamada direta ao index.php: funciona em Apache e Nginx sem regras de reescrita.
    return '/api/index.php?r='.rawurlencode('/'.$kind.'/'.$id).'&e='.$expiry.'&s='.$sig;
}
function record(array $row): array {
    // Histórico: todas as versões por posição, mais recente primeiro; "fotos" guarda só a atual.
    $photos = new stdClass(); $history = new stdClass();
    foreach (sql('SELECT id,posicao_chave,uploaded_at,updated_at,com_metadados FROM vistoria_fotos WHERE vistoria_id=? ORDER BY uploaded_at DESC, created_at DESC, id', [$row['id']])->fetchAll() as $photo) {
        $k = $photo['posicao_chave'];
        $item = ['id'=>$photo['id'], 'url'=>signedUrl($photo['id']), 'uploaded_at'=>gmdate('c',strtotime($photo['uploaded_at'].' UTC')), 'updated_at'=>gmdate('c',strtotime($photo['updated_at'].' UTC')), 'metadados'=>(bool)$photo['com_metadados']];
        if (!isset($photos->$k)) { $photos->$k = $item; $history->$k = []; }
        $history->{$k}[] = $item;
    }
    $docs = array_map(fn($d) => ['id'=>$d['id'], 'url'=>signedUrl($d['id'],'doc'), 'created_at'=>gmdate('c',strtotime($d['created_at'].' UTC'))],
        sql('SELECT id,created_at FROM vistoria_documentos WHERE vistoria_id=? ORDER BY arquivo_path=? DESC, created_at DESC, id', [$row['id'], $row['documento_path']])->fetchAll());
    $result = array_intersect_key($row,array_flip(['id','placa','marca','modelo','cor','chassi','km','cambio','retrovisor','vidros','observacoes']));
    $result['ano'] = $row['ano_modelo'] === null ? null : (string)$row['ano_modelo'];
    $result['km'] = $row['km'] === null ? null : (string)$row['km'];
    $result['created_at'] = gmdate('c',strtotime($row['created_at'].' UTC')); $result['updated_at'] = gmdate('c',strtotime($row['updated_at'].' UTC')); $result['fotos'] = $photos; $result['historico'] = $history; $result['documentos'] = $docs; $url = $docs[0]['url'] ?? ((string)$row['documento_path']!=='' ? signedUrl($row['id'],'doc') : null); if ($url!==null) $result['documento_url'] = $url; $oc = json_decode((string)($row['ocultas'] ?? ''), true); $result['ocultas'] = is_array($oc) ? array_values(array_filter($oc, 'is_string')) : [];
    $result['ano_fabricacao'] = $row['ano_fabricacao'] === null ? null : (string)$row['ano_fabricacao'];
    $result['renavam'] = $row['renavam'];
    // O link público só vale até a data escolhida; vencido, some da resposta.
    $vence = ($row['link_publico'] ?? null) !== null && ($row['link_expira_em'] ?? null) !== null ? strtotime($row['link_expira_em'].' UTC') : 0;
    $result['link_publico'] = $vence > time() ? $row['link_publico'] : null; $result['link_expira_em'] = $vence > time() ? gmdate('c', $vence) : null;
    // Pedido de fotos: o que já está pago (feito ou quitado) e a cobrança em aberto.
    $result['pedido'] = pedidoInfo($row['id'], array_keys((array)$photos));
    // Análise do cliente: só existe depois que um pedido é finalizado.
    $result['analise'] = in_array($row['analise'] ?? null, ANALISES, true) ? $row['analise'] : null;
    $result['responsavel_id'] = $row['responsavel_id'] ?? null; $result['dono'] = null; $result['responsavel'] = null;
    foreach (sql('SELECT id,usuario FROM usuarios WHERE id IN (?,?)', [$row['usuario_id'], (string)($row['responsavel_id'] ?? '')])->fetchAll() as $u) {
        if ($u['id'] === $row['usuario_id']) $result['dono'] = $u['usuario'];
        if ($u['id'] === ($row['responsavel_id'] ?? null)) $result['responsavel'] = $u['usuario'];
    }
    $result['combustivel'] = $row['combustivel'];
    foreach (['valor_fipe','valor_venda'] as $name) $result[$name] = ($row[$name] ?? null) === null ? null : number_format((float)$row[$name], 2, '.', '');
    return $result;
}
function pedidoInfo(string $id, array $feitas): array {
    // Fotos já feitas contam como pagas; só existe uma cobrança em aberto por carro.
    // Etapas: pendente (pedido feito) -> pago (pagamento confirmado, em produção, prazo correndo) -> finalizado.
    $pagas = $feitas; $pendente = null; $andamento = null; $producao = []; $main = positions()['main'];
    $iso = fn(?string $t): ?string => $t === null ? null : gmdate('c', strtotime($t.' UTC'));
    foreach (sql('SELECT * FROM pedidos WHERE vistoria_id=? ORDER BY created_at DESC, id', [$id])->fetchAll() as $p) {
        $fotos = json_decode((string)$p['fotos'], true); $fotos = is_array($fotos) ? array_values(array_filter($fotos, 'is_string')) : [];
        // Cada foto com o seu preço; pedidos antigos (sem itens) usam o valor único da época.
        $itens = []; $salvos = json_decode((string)($p['itens'] ?? ''), true);
        foreach (is_array($salvos) ? $salvos : [] as $i) { if (is_array($i) && is_string($i['foto'] ?? null) && isset(PRECOS_FOTO[$i['tipo'] ?? '']) && is_numeric($i['valor'] ?? null)) $itens[] = ['foto'=>$i['foto'], 'tipo'=>$i['tipo'], 'valor'=>number_format((float)$i['valor'], 2, '.', '')]; }
        if (!$itens) foreach ($fotos as $f) $itens[] = ['foto'=>$f, 'tipo'=>in_array($f, $main, true) ? 'principal' : 'adicional', 'valor'=>number_format((float)$p['valor_unitario'], 2, '.', '')];
        $base = ['id'=>$p['id'], 'fotos'=>$fotos, 'itens'=>$itens, 'quantidade'=>(int)$p['quantidade'], 'total'=>number_format((float)$p['total'], 2, '.', '')];
        if ($p['status'] === 'pendente') { if ($pendente === null) $pendente = $base + ['pix'=>$p['pix_copia_cola'], 'created_at'=>$iso($p['created_at']), 'informado_em'=>$iso($p['informado_em'] ?? null)]; continue; }
        $pagas = array_merge($pagas, $fotos);
        if ($p['status'] === 'pago') $producao = array_merge($producao, $fotos);
        if ($andamento === null) $andamento = $base + ['status'=>$p['status'], 'pago_em'=>$iso($p['pago_em']), 'prazo_em'=>$p['pago_em'] === null ? null : gmdate('c', strtotime($p['pago_em'].' UTC') + PRAZO_ENTREGA_HORAS * 3600), 'finalizado_em'=>$iso($p['finalizado_em'] ?? null)];
    }
    return ['pagas'=>array_values(array_unique($pagas)), 'em_producao'=>array_values(array_unique($producao)), 'pendente'=>$pendente, 'andamento'=>$andamento, 'precos'=>array_map(fn(float $v): string => number_format($v, 2, '.', ''), PRECOS_FOTO)];
}
function vehicleValues(array $data): array {
    $placa=strtoupper(field($data,'placa',8,true)); if (!preg_match('/^[A-Z]{3}-?[0-9][A-Z0-9][0-9]{2}$/D',$placa)) fail(400,'Placa inválida.');
    $km=field($data,'km',15); if (!validKm($km)) fail(400,'KM deve conter apenas números.');
    $values=[$placa,field($data,'marca',80,true),field($data,'modelo',150,true)];
    foreach (['ano_fabricacao','ano'] as $name) { $year=field($data,$name,4); if ($year!=='' && (!ctype_digit($year) || (int)$year<1900 || (int)$year>2100)) fail(400,'Ano inválido.'); $values[]=$year===''?null:$year; }
    foreach (['cor'=>40,'chassi'=>17,'renavam'=>20,'combustivel'=>50] as $name=>$max) $values[]=field($data,$name,$max) ?: null;
    $values[]=$km===''?null:$km;
    foreach (['cambio'=>30,'retrovisor'=>30,'vidros'=>30,'observacoes'=>10000] as $name=>$max) $values[]=field($data,$name,$max) ?: null;
    // Valores em reais (tabela FIPE e venda): opcionais, com até dois centavos.
    foreach (['valor_fipe','valor_venda'] as $name) { $valor=field($data,$name,13); if (!validMoney($valor)) fail(400,'Valor inválido.'); $values[]=$valor===''?null:$valor; }
    return $values;
}
function deleteFilesAfterCommit(array $paths): void {
    foreach (array_unique($paths) as $path) {
        if (!is_string($path) || !preg_match('/^[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/D',$path)) continue;
        $file=storage().'/'.$path;
        if (!is_file($file) || unlink($file)) sql('DELETE FROM limpeza_arquivos WHERE arquivo_path=?',[$path]);
    }
}
try {
    date_default_timezone_set('UTC');
    // Sem configuração extra: o endereço vem do próprio domínio (sempre HTTPS) e a chave
    // interna é derivada da senha do banco, que só existe no servidor.
    $host = (string)($_SERVER['HTTP_HOST'] ?? '');
    $app = config('APP_URL') ?: (preg_match('/^[A-Za-z0-9.-]+(:\d+)?$/D', $host) ? 'https://'.$host : '');
    $key = config('VISTORIA_API_KEY') ?: (config('MYSQL_PASSWORD') !== '' ? hash('sha256', 'vistoriaautos|'.config('MYSQL_PASSWORD').'|'.config('MYSQL_DATABASE')) : '');
    // conexao.php sem senha do banco (cópia em branco enviada por cima da configurada): aviso claro, sem expor dados.
    if (strlen($key)<32) fail(503,'Servidor sem configuração: preencha o conexao.php.');
    if (!str_starts_with($app,'https://')) throw new RuntimeException('Configuração segura ausente.');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    // Rota em ?r=/auth/login (Nginx sem reescrita) ou no caminho /api/... (Apache).
    $route = $_GET['r'] ?? null;
    $path = is_string($route) && str_starts_with($route,'/') ? $route : (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $path = preg_replace('#^/api(/index\.php)?#','',(string)strtok($path,'?'));
    if ($method === 'GET' && preg_match('#^/(files|doc)/([a-f0-9-]{36})$#D',$path,$match)) {
        $expiry = (string)($_GET['e'] ?? ''); $sig = (string)($_GET['s'] ?? ''); $isDoc = $match[1]==='doc';
        if (!ctype_digit($expiry) || (int)$expiry < time() || (int)$expiry > time()+300 || !hash_equals(hash_hmac('sha256',($isDoc?'doc:':'').$match[2].'|'.$expiry,$key),$sig)) fail(403,'Link expirado.');
        $item = $isDoc ? sql('SELECT arquivo_path FROM vistoria_documentos WHERE id=? UNION ALL SELECT documento_path FROM vistorias WHERE id=? LIMIT 1',[$match[2],$match[2]])->fetch() : sql('SELECT arquivo_path FROM vistoria_fotos WHERE id=?',[$match[2]])->fetch();
        if (!$item) fail(404,'Arquivo não encontrado.');
        $file = storage().'/'.$item['arquivo_path']; if (!is_file($file)) fail(404,'Arquivo indisponível.');
        header('Content-Disposition: '.(isset($_GET['download'])?'attachment':'inline').'; filename="'.($isDoc?'crlv.pdf':basename($item['arquivo_path'])).'"');
        header('Content-Type: '.(new finfo(FILEINFO_MIME_TYPE))->file($file)); header('Content-Length: '.filesize($file)); readfile($file); exit;
    }
    ensureBanco();
    $givenKey = $_SERVER['HTTP_X_API_KEY'] ?? '';
    $api = is_string($givenKey) && $givenKey !== '' && hash_equals($key,$givenKey);
    if ($givenKey !== '' && !$api) fail(403,'Acesso não autorizado.');
    if (!$api) {
        if ($method !== 'GET' && (($_SERVER['HTTP_ORIGIN'] ?? '') !== $app || ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'VistoriaAutos')) fail(403,'Origem inválida.');
        if (isset($_SERVER['HTTP_ORIGIN']) && $_SERVER['HTTP_ORIGIN'] !== $app) fail(403,'Origem inválida.');
    }
    // Link público de um carro: somente leitura e sem login; o código secreto do endereço identifica o carro.
    if (preg_match('#^/publico/([a-f0-9]{48})$#D',$path,$match)) {
        if ($method!=='GET') fail(405,'Somente leitura.');
        $row=sql('SELECT v.* FROM vistorias v JOIN usuarios u ON u.id=v.usuario_id WHERE v.link_publico=? AND v.link_expira_em>UTC_TIMESTAMP() AND u.ativo=1',[$match[1]])->fetch();
        if (!$row) fail(404,'Link indisponível.');
        reply(publicRecord(record($row)));
    }
    $token = $api ? preg_replace('/^Bearer /','',$_SERVER['HTTP_AUTHORIZATION'] ?? '') : ($_COOKIE['vistoria_session'] ?? '');
    if ($method === 'POST' && $path === '/auth/register') {
        // Cadastro público: a conta nasce como cliente e só entra depois que um administrador aprovar.
        $data=body(); $email=strtolower(trim(field($data,'email',254,true))); $password=field($data,'senha',128,true);
        if (!emailValido($email)) fail(422,'Informe um e-mail válido.');
        if (strlen($password)<6) fail(422,'A senha deve ter pelo menos 6 caracteres.');
        if (sql('SELECT 1 FROM usuarios WHERE LOWER(usuario)=?',[$email])->fetch()) fail(409,'Este e-mail já está cadastrado.');
        sql('INSERT INTO usuarios (id,usuario,senha_hash,admin,tipo,aprovado) VALUES (?,?,?,0,?,0)',[uuid(),$email,password_hash($password,PASSWORD_DEFAULT),'cliente']);
        reply(['ok'=>true]);
    }
    if ($method === 'POST' && $path === '/auth/login') {
        // Entra com o e-mail (ou o nome antigo) gravado em usuario; sem bloqueio por tentativas.
        $data=body(); $email=strtolower(trim(field($data,'email',254,true))); $password=field($data,'senha',128,true);
        $user=sql('SELECT id,senha_hash,aprovado FROM usuarios WHERE LOWER(usuario)=? AND ativo=1',[$email])->fetch();
        $hash=$user ? $user['senha_hash'] : '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi';
        if (!password_verify($password,$hash) || !$user) fail(401,'Login inválido.');
        if (!(int)$user['aprovado']) fail(403,'Seu cadastro aguarda a aprovação do administrador.');
        $token=bin2hex(random_bytes(32)); sql('INSERT INTO sessoes (token_hash,usuario_id,expires_at) VALUES (?,?,UTC_TIMESTAMP() + INTERVAL 8 HOUR)',[hash('sha256',$token),$user['id']]);
        if (!$api) setcookie('vistoria_session',$token,['expires'=>time()+28800,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Strict']);
        reply($api ? ['token'=>$token] : ['ok'=>true]);
    }
    if (!$token || !preg_match('/^[a-f0-9]{64}$/D',$token)) fail(401,'Faça login.');
    $user=sql('SELECT u.id,u.usuario,u.tipo,u.senha_hash FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND u.ativo=1 AND u.aprovado=1',[hash('sha256',$token)])->fetch();
    if (!$user) fail(401,'Sessão inválida.');
    // Só o tipo "admin" entra no painel; o cliente pede, paga e acompanha.
    $user['admin']=$user['tipo']==='admin';
    if ($method==='GET' && $path==='/auth/me') reply(['usuario'=>$user['usuario'],'email'=>$user['usuario'],'admin'=>$user['admin'],'tipo'=>$user['tipo']]);
    if ($method==='POST' && $path==='/auth/senha') {
        // Perfil: troca a própria senha e encerra as outras sessões da conta.
        $data=body(); $atual=field($data,'atual',128,true); $nova=field($data,'nova',128,true);
        if (!password_verify($atual,$user['senha_hash'])) fail(422,'A senha atual não confere.');
        if (strlen($nova)<6) fail(422,'A nova senha deve ter pelo menos 6 caracteres.');
        sql('UPDATE usuarios SET senha_hash=? WHERE id=?',[password_hash($nova,PASSWORD_DEFAULT),$user['id']]);
        sql('DELETE FROM sessoes WHERE usuario_id=? AND token_hash<>?',[$user['id'],hash('sha256',$token)]);
        reply(['ok'=>true]);
    }
    if ($method==='GET' && $path==='/usuarios') {
        if (!$user['admin']) fail(403,'Somente administradores.');
        reply(array_map(fn($u)=>['id'=>$u['id'],'usuario'=>$u['usuario']],sql('SELECT id,usuario FROM usuarios WHERE ativo=1 AND aprovado=1 AND admin=1 ORDER BY usuario LIMIT 500')->fetchAll()));
    }
    // Contas e seus tipos: só administradores veem e mudam; ninguém muda o próprio tipo (sempre sobra um administrador).
    if ($method==='GET' && $path==='/contas') {
        if (!$user['admin']) fail(403,'Somente administradores.');
        reply(array_map(fn($u)=>['id'=>$u['id'],'usuario'=>$u['usuario'],'email'=>$u['usuario'],'tipo'=>$u['tipo'],'aprovado'=>(bool)$u['aprovado'],'created_at'=>gmdate('c',strtotime($u['created_at'].' UTC'))],sql('SELECT id,usuario,tipo,aprovado,created_at FROM usuarios WHERE ativo=1 ORDER BY aprovado,usuario LIMIT 500')->fetchAll()));
    }
    if ($method==='POST' && $path==='/contas') {
        // Contas novas só nascem aqui, criadas por um administrador.
        if (!$user['admin']) fail(403,'Somente administradores criam contas.');
        $data=body(); $email=strtolower(trim(field($data,'email',254,true))); $password=field($data,'senha',128,true); $tipo=$data['tipo'] ?? 'cliente';
        if (!is_string($tipo) || !in_array($tipo,TIPOS_CONTA,true)) fail(400,'Tipo de conta inválido.');
        if (!emailValido($email)) fail(422,'Informe um e-mail válido.');
        if (strlen($password)<6) fail(422,'A senha deve ter pelo menos 6 caracteres.');
        if (sql('SELECT 1 FROM usuarios WHERE LOWER(usuario)=?',[$email])->fetch()) fail(409,'Este e-mail já está cadastrado.');
        sql('INSERT INTO usuarios (id,usuario,senha_hash,admin,tipo) VALUES (?,?,?,?,?)',[uuid(),$email,password_hash($password,PASSWORD_DEFAULT),$tipo==='admin'?1:0,$tipo]);
        reply(['ok'=>true]);
    }
    // Cadastros feitos na tela de entrada: o administrador aprova (libera o acesso) ou recusa (apaga o pedido).
    if ($method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/(aprovar|recusar)$#D',$path,$match)) {
        if (!$user['admin']) fail(403,'Somente administradores.');
        if (!sql('SELECT 1 FROM usuarios WHERE id=? AND ativo=1 AND aprovado=0',[$match[1]])->fetch()) fail(404,'Conta não encontrada.');
        if ($match[2]==='aprovar') sql('UPDATE usuarios SET aprovado=1 WHERE id=?',[$match[1]]);
        else sql('DELETE FROM usuarios WHERE id=? AND aprovado=0',[$match[1]]);
        reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/email$#D',$path,$match)) {
        if (!$user['admin']) fail(403,'Somente administradores.');
        $email=strtolower(trim(field(body(),'email',254,true))); if (!emailValido($email)) fail(422,'Informe um e-mail válido.');
        if (!sql('SELECT 1 FROM usuarios WHERE id=? AND ativo=1',[$match[1]])->fetch()) fail(404,'Conta não encontrada.');
        if (sql('SELECT 1 FROM usuarios WHERE LOWER(usuario)=? AND id<>?',[$email,$match[1]])->fetch()) fail(409,'Este e-mail já está cadastrado.');
        sql('UPDATE usuarios SET usuario=? WHERE id=?',[$email,$match[1]]); reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/senha$#D',$path,$match)) {
        // Senha esquecida: o administrador define uma nova e as sessões daquela conta são encerradas.
        if (!$user['admin']) fail(403,'Somente administradores.');
        $nova=field(body(),'senha',128,true); if (strlen($nova)<6) fail(422,'A senha deve ter pelo menos 6 caracteres.');
        if (!sql('SELECT 1 FROM usuarios WHERE id=? AND ativo=1',[$match[1]])->fetch()) fail(404,'Conta não encontrada.');
        sql('UPDATE usuarios SET senha_hash=? WHERE id=?',[password_hash($nova,PASSWORD_DEFAULT),$match[1]]);
        sql('DELETE FROM sessoes WHERE usuario_id=? AND token_hash<>?',[$match[1],hash('sha256',$token)]);
        reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/tipo$#D',$path,$match)) {
        if (!$user['admin']) fail(403,'Somente administradores.');
        $tipo=body()['tipo'] ?? null; if (!is_string($tipo) || !in_array($tipo,TIPOS_CONTA,true)) fail(400,'Tipo de conta inválido.');
        if ($match[1]===$user['id']) fail(409,'Você não pode mudar o tipo da sua própria conta.');
        if (!sql('SELECT 1 FROM usuarios WHERE id=? AND ativo=1 AND aprovado=1',[$match[1]])->fetch()) fail(404,'Conta não encontrada.');
        sql('UPDATE usuarios SET tipo=?,admin=? WHERE id=?',[$tipo,$tipo==='admin'?1:0,$match[1]]);
        // Quem deixa de administrar também deixa de ser responsável por pedidos.
        if ($tipo!=='admin') sql('UPDATE vistorias SET responsavel_id=NULL WHERE responsavel_id=?',[$match[1]]);
        reply(['ok'=>true]);
    }
    if ($method==='POST' && $path==='/auth/logout') { sql('DELETE FROM sessoes WHERE token_hash=?',[hash('sha256',$token)]); setcookie('vistoria_session','',['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Strict']); reply(['ok'=>true]); }
    // CRLV review: authentication above applies to every read and write.
    if ($method==='GET' && $path==='/crlv') {
        reply(sql("SELECT id,nome_arquivo,COALESCE(JSON_UNQUOTE(JSON_EXTRACT(campos,'$.placa')),'') AS placa,created_at FROM crlv_importacoes WHERE usuario_id=? ORDER BY created_at DESC LIMIT 100",[$user['id']])->fetchAll());
    }
    if ($method==='GET' && preg_match('#^/crlv/([a-f0-9-]{36})$#D',$path,$match)) {
        $row=sql('SELECT id,campos,qr_imagem,qr_texto,nome_arquivo,created_at FROM crlv_importacoes WHERE id=? AND usuario_id=?',[$match[1],$user['id']])->fetch();
        if (!$row) fail(404,'Documento não encontrado.');
        $row['campos']=json_decode($row['campos'],true,512,JSON_THROW_ON_ERROR); reply($row);
    }
    if ($method==='POST' && $path==='/crlv') {
        $raw=$_POST['campos'] ?? ''; if (!is_string($raw) || strlen($raw)>100000) fail(400,'Dados inválidos.');
        $campos=json_decode($raw,true); if (!is_array($campos)) fail(400,'Dados inválidos.');
        $keys=CRLV_FIELDS; $clean=[];
        foreach ($keys as $name) $clean[$name]=field($campos,$name,in_array($name,['observacoes','informacoes_seguro','emissao'],true)?10000:1000);
        $qr=field($_POST,'qr_imagem',2000000); $qrText=field($_POST,'qr_texto',20000);
        if ($qr!=='' && (!preg_match('#^data:image/png;base64,([A-Za-z0-9+/=]+)$#D',$qr,$png) || !str_starts_with((string)base64_decode($png[1],true),"\x89PNG\r\n\x1a\n"))) fail(400,'QR Code inválido.');
        $name=basename((string)($_FILES['documento']['name'] ?? 'crlv.pdf')); if (mb_strlen($name)>255) fail(400,'Nome do arquivo muito longo.');
        $file=saveFile('documento',false); $id=uuid(); db()->beginTransaction();
        sql('INSERT INTO crlv_importacoes (id,usuario_id,campos,qr_imagem,qr_texto,nome_arquivo,arquivo_path) VALUES (?,?,?,?,?,?,?)',[$id,$user['id'],json_encode($clean,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$qr,$qrText,$name,$file]);
        sql('DELETE FROM limpeza_arquivos WHERE arquivo_path=?',[$file]); db()->commit(); reply(['id'=>$id]);
    }
    // Quem alcança cada carro: o dono; e administradores, nos pedidos de clientes ou onde são responsáveis.
    // Clientes só leem os próprios carros e criam o pedido de fotos; alterações são de administradores.
    $own=$user['id'];
    if (preg_match('#^/vistorias/([a-f0-9-]{36})(/.*)?$#D',$path,$match)) {
        $alvo=sql('SELECT v.usuario_id,v.responsavel_id,u.admin FROM vistorias v JOIN usuarios u ON u.id=v.usuario_id WHERE v.id=?',[$match[1]])->fetch();
        $pode=$alvo && ($alvo['usuario_id']===$user['id'] || ($user['admin'] && (!(int)$alvo['admin'] || $alvo['responsavel_id']===$user['id'])));
        if (!$pode) fail(404,'Cadastro não encontrado.');
        if (!$user['admin'] && $method!=='GET' && !in_array($match[2] ?? '',['/pedido','/pedido/informar','/analise'],true)) fail(403,'Somente administradores podem alterar.');
        $own=$alvo['usuario_id'];
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/responsavel$#D',$path,$match)) {
        $rid=body()['usuario_id'] ?? null;
        if ($rid!==null && (!is_string($rid) || !sql('SELECT 1 FROM usuarios WHERE id=? AND ativo=1 AND aprovado=1 AND admin=1',[$rid])->fetch())) fail(400,'Responsável inválido.');
        sql('UPDATE vistorias SET responsavel_id=? WHERE id=?',[$rid,$match[1]]); reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/pedido$#D',$path,$match)) {
        // O preço é sempre calculado aqui, foto por foto; a tela só mostra.
        $id=$match[1]; $lista=body()['fotos'] ?? null; if (!is_array($lista)) fail(400,'Escolha as fotos.');
        $lista=array_values(array_unique(array_filter($lista,'is_string')));
        if (!$lista || array_diff($lista,positions()['all'])) fail(400,'Escolha fotos válidas.');
        $feitas=sql('SELECT DISTINCT posicao_chave FROM vistoria_fotos WHERE vistoria_id=?',[$id])->fetchAll(PDO::FETCH_COLUMN);
        $historico=pedidoInfo($id,$feitas);
        $pedidoPosterior=$historico['andamento'] !== null;
        if (array_intersect($lista,$historico['em_producao'])) fail(409,'Uma das fotos escolhidas já está em produção.');
        if (!$user['admin'] && sql("SELECT 1 FROM pedidos WHERE vistoria_id=? AND status='pendente' AND informado_em IS NOT NULL",[$id])->fetch()) fail(409,'O pagamento deste pedido já foi informado e está em conferência.');
        $itens=[]; $total=0.0;
        foreach ($lista as $foto) { $tipo=tipoFoto($foto,$pedidoPosterior); $valor=precoFoto($tipo); $total+=$valor; $itens[]=['foto'=>$foto,'tipo'=>$tipo,'valor'=>number_format($valor,2,'.','')]; }
        $n=count($lista); $unit=$total/$n; $pid=uuid();
        db()->beginTransaction();
        sql("DELETE FROM pedidos WHERE vistoria_id=? AND status='pendente'",[$id]);
        sql('INSERT INTO pedidos (id,vistoria_id,fotos,itens,quantidade,valor_unitario,total) VALUES (?,?,?,?,?,?,?)',[$pid,$id,json_encode($lista),json_encode($itens),$n,$unit,$total]);
        db()->commit();
        $car=sql('SELECT placa,marca,modelo FROM vistorias WHERE id=?',[$id])->fetch();
        $pix=gerarPix(['referencia'=>$pid,'valor'=>number_format($total,2,'.',''),'quantidade'=>$n,'itens'=>$itens,'fotos'=>$lista,'placa'=>$car['placa'],'descricao'=>'Vistoria '.$car['placa'].' - '.$n.' foto(s)','solicitante'=>$user['usuario']]);
        if ($pix) sql('UPDATE pedidos SET pix_copia_cola=?,referencia=? WHERE id=?',[$pix['pix'],$pix['referencia'],$pid]);
        reply(pedidoInfo($id,$feitas));
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/pedido/informar$#D',$path,$match)) {
        // "Já paguei": quem pediu avisa; o pedido só entra em produção quando um administrador confere.
        $ok=sql("UPDATE pedidos SET informado_em=COALESCE(informado_em,UTC_TIMESTAMP()) WHERE vistoria_id=? AND status='pendente'",[$match[1]])->rowCount();
        if (!$ok && !sql("SELECT 1 FROM pedidos WHERE vistoria_id=? AND status='pendente'",[$match[1]])->fetch()) fail(404,'Não há cobrança em aberto.');
        reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/pedido/pago$#D',$path,$match)) {
        // Pagamento conferido, só por administradores (bloqueio acima): o pedido entra em produção e o prazo de entrega começa.
        $ok=sql("UPDATE pedidos SET status='pago',pago_em=UTC_TIMESTAMP() WHERE vistoria_id=? AND status='pendente'",[$match[1]])->rowCount();
        if (!$ok) fail(404,'Não há cobrança em aberto.');
        reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/pedido/finalizar$#D',$path,$match)) {
        // Finalizado: todas as fotos pagas já foram enviadas; o carro ganha um link público válido.
        // Cada foto pedida precisa de uma versão enviada depois do pedido (vale também para as atualizações).
        $id=$match[1]; $abertos=sql("SELECT fotos,created_at FROM pedidos WHERE vistoria_id=? AND status='pago'",[$id])->fetchAll();
        if (!$abertos) fail(404,'Não há pedido em produção.');
        foreach ($abertos as $aberto) {
            $pedidas=json_decode((string)$aberto['fotos'],true); $pedidas=is_array($pedidas) ? array_filter($pedidas,'is_string') : [];
            $novas=sql('SELECT DISTINCT posicao_chave FROM vistoria_fotos WHERE vistoria_id=? AND uploaded_at>=?',[$id,$aberto['created_at']])->fetchAll(PDO::FETCH_COLUMN);
            if (array_diff($pedidas,$novas)) fail(409,'Envie todas as fotos do pedido antes de finalizar.');
        }
        sql("UPDATE pedidos SET status='finalizado',finalizado_em=UTC_TIMESTAMP() WHERE vistoria_id=? AND status='pago'",[$id]);
        // Com o link liberado, o controle do cliente começa em pré-análise.
        sql("UPDATE vistorias SET analise=COALESCE(analise,'pre_analise') WHERE id=?",[$id]);
        sql('UPDATE vistorias SET link_publico=?,link_expira_em=UTC_TIMESTAMP() + INTERVAL 24 HOUR WHERE id=? AND (link_publico IS NULL OR link_expira_em IS NULL OR link_expira_em<=UTC_TIMESTAMP())',[bin2hex(random_bytes(24)),$id]);
        reply(['ok'=>true]);
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/analise$#D',$path,$match)) {
        // Controle interno de quem pediu: pré-análise, em análise ou aprovado, depois que o pedido foi finalizado.
        if ($own!==$user['id']) fail(403,'Somente o dono altera a análise interna.');
        $status=body()['status'] ?? null; if (!is_string($status) || !in_array($status,ANALISES,true)) fail(400,'Situação inválida.');
        if (!sql('UPDATE vistorias SET analise=? WHERE id=? AND analise IS NOT NULL',[$status,$match[1]])->rowCount() && !sql('SELECT 1 FROM vistorias WHERE id=? AND analise IS NOT NULL',[$match[1]])->fetch()) fail(409,'O pedido ainda não foi finalizado.');
        reply(['ok'=>true]);
    }
    if (preg_match('#^/vistorias/([a-f0-9-]{36})/link-publico$#D',$path,$match)) {
        // POST cria (ou troca) o endereço público do carro, válido por 1 a 7 dias (24 horas se nada for escolhido); DELETE desativa.
        $row=sql('SELECT id FROM vistorias WHERE id=? AND usuario_id=?',[$match[1],$own])->fetch(); if (!$row) fail(404,'Cadastro não encontrado.');
        // O acesso administrativo já foi validado acima. Recriar um link não depende
        // de pedidos: carros antigos também podem ser compartilhados novamente.
        if ($method==='POST') sql('UPDATE vistorias SET link_publico=?,link_expira_em=UTC_TIMESTAMP() + INTERVAL ? DAY WHERE id=?',[bin2hex(random_bytes(24)),diasLink(body()['dias'] ?? null),$match[1]]);
        elseif ($method==='DELETE') sql('UPDATE vistorias SET link_publico=NULL,link_expira_em=NULL WHERE id=?',[$match[1]]);
        else fail(405,'Método não permitido.');
        reply(['token'=>sql('SELECT link_publico FROM vistorias WHERE id=?',[$match[1]])->fetch()['link_publico']]);
    }
    if ($method==='GET' && $path==='/vistorias') { $rows=$user['admin'] ? sql('SELECT v.* FROM vistorias v JOIN usuarios u ON u.id=v.usuario_id WHERE v.usuario_id=? OR v.responsavel_id=? OR u.admin=0 ORDER BY v.created_at DESC LIMIT 100',[$user['id'],$user['id']])->fetchAll() : sql('SELECT * FROM vistorias WHERE usuario_id=? ORDER BY created_at DESC LIMIT 100',[$user['id']])->fetchAll(); reply(array_map('record',$rows)); }
    if ($method==='POST' && $path==='/vistorias') {
        $raw=$_POST['dados'] ?? ''; if (!is_string($raw) || strlen($raw)>16384) fail(400,'Dados inválidos.');
        $data=json_decode($raw,true); if (!is_array($data)) fail(400,'Dados inválidos.');
        $values=vehicleValues($data);
        // O CRLV é opcional: sem arquivo, o cadastro nasce só com os dados digitados.
        $temDoc=isset($_FILES['documento']) && ($_FILES['documento']['error'] ?? UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_NO_FILE;
        $document=$temDoc ? saveFile('documento',false) : ''; $id=uuid(); db()->beginTransaction();
        sql('INSERT INTO vistorias (id,usuario_id,placa,marca,modelo,ano_fabricacao,ano_modelo,cor,chassi,renavam,combustivel,km,cambio,retrovisor,vidros,observacoes,valor_fipe,valor_venda,documento_path) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',array_merge([$id,$user['id']],$values,[$document]));
        if ($temDoc) { sql('INSERT INTO vistoria_documentos (id,vistoria_id,arquivo_path) VALUES (?,?,?)',[uuid(),$id,$document]); sql('DELETE FROM limpeza_arquivos WHERE arquivo_path=?',[$document]); }
        db()->commit(); reply(['id'=>$id]);
    }
    if ($method==='POST' && preg_match('#^/vistorias/([a-f0-9-]{36})/documento$#D',$path,$match)) {
        $id=$match[1]; if (!sql('SELECT id FROM vistorias WHERE id=? AND usuario_id=?',[$id,$own])->fetch()) fail(404,'Cadastro não encontrado.');
        $file=saveFile('documento',false); db()->beginTransaction();
        sql('SELECT id FROM vistorias WHERE id=? AND usuario_id=? FOR UPDATE',[$id,$own])->fetch();
        // Versão nova vira a atual; as anteriores ficam no histórico até o usuário excluir.
        sql('INSERT INTO vistoria_documentos (id,vistoria_id,arquivo_path) VALUES (?,?,?)',[uuid(),$id,$file]);
        sql('UPDATE vistorias SET documento_path=?,updated_at=UTC_TIMESTAMP() WHERE id=?',[$file,$id]);
        sql('DELETE FROM limpeza_arquivos WHERE arquivo_path=?',[$file]); db()->commit();
        reply(['ok'=>true]);
    }
    if ($method==='DELETE' && preg_match('#^/vistorias/([a-f0-9-]{36})/documentos/([a-f0-9-]{36})$#D',$path,$match)) {
        $id=$match[1]; db()->beginTransaction();
        $v=sql('SELECT documento_path FROM vistorias WHERE id=? AND usuario_id=? FOR UPDATE',[$id,$own])->fetch();
        if (!$v) { db()->rollBack(); fail(404,'Cadastro não encontrado.'); }
        $doc=sql('SELECT arquivo_path FROM vistoria_documentos WHERE id=? AND vistoria_id=?',[$match[2],$id])->fetch();
        if (!$doc) { db()->rollBack(); fail(404,'Documento não encontrado.'); }
        $next=sql('SELECT arquivo_path FROM vistoria_documentos WHERE vistoria_id=? AND id<>? ORDER BY created_at DESC, id LIMIT 1',[$id,$match[2]])->fetch();
        if (!$next) { db()->rollBack(); fail(409,'Este é o único documento do carro.'); }
        sql('DELETE FROM vistoria_documentos WHERE id=?',[$match[2]]);
        if ($v['documento_path']===$doc['arquivo_path']) sql('UPDATE vistorias SET documento_path=?,updated_at=UTC_TIMESTAMP() WHERE id=?',[$next['arquivo_path'],$id]);
        sql('INSERT INTO limpeza_arquivos (arquivo_path) VALUES (?)',[$doc['arquivo_path']]); db()->commit();
        deleteFilesAfterCommit([$doc['arquivo_path']]);
        reply(['ok'=>true]);
    }
    if (preg_match('#^/vistorias/([a-f0-9-]{36})(?:/fotos/([a-z-]+)(?:/([a-f0-9-]{36}))?)?$#D',$path,$match)) {
        $id=$match[1]; $row=sql('SELECT * FROM vistorias WHERE id=? AND usuario_id=?',[$id,$own])->fetch(); if (!$row) fail(404,'Cadastro não encontrado.');
        if ($method==='GET' && !isset($match[2])) reply(record($row));
        if (($method==='PUT' || $method==='PATCH') && !isset($match[2])) {
            $values=vehicleValues(body());
            sql('UPDATE vistorias SET placa=?,marca=?,modelo=?,ano_fabricacao=?,ano_modelo=?,cor=?,chassi=?,renavam=?,combustivel=?,km=?,cambio=?,retrovisor=?,vidros=?,observacoes=?,valor_fipe=?,valor_venda=?,updated_at=UTC_TIMESTAMP() WHERE id=? AND usuario_id=?',array_merge($values,[$id,$own]));
            reply(record(sql('SELECT * FROM vistorias WHERE id=? AND usuario_id=?',[$id,$own])->fetch()));
        }
        if ($method==='POST' && isset($match[2]) && $match[2]==='ocultas' && empty($match[3])) {
            // Lista de modelos adicionais escondidos; só posições adicionais válidas.
            $p=positions(); $lista=body()['ocultas'] ?? null; if (!is_array($lista)) fail(400,'Lista inválida.');
            $lista=array_values(array_unique(array_intersect(array_filter($lista,'is_string'), array_diff($p['all'],$p['main'],$p['extra'] ?? []))));
            sql('UPDATE vistorias SET ocultas=? WHERE id=? AND usuario_id=?',[json_encode($lista),$id,$own]);
            reply(['ok'=>true]);
        }
        if ($method==='DELETE' && !isset($match[2])) {
            db()->beginTransaction();
            $locked=sql('SELECT documento_path FROM vistorias WHERE id=? AND usuario_id=? FOR UPDATE',[$id,$own])->fetch();
            if (!$locked) fail(404,'Cadastro não encontrado.');
            $photos=sql('SELECT arquivo_path FROM vistoria_fotos WHERE vistoria_id=? UNION ALL SELECT arquivo_path FROM vistoria_documentos WHERE vistoria_id=?',[$id,$id])->fetchAll();
            $paths=array_merge([$locked['documento_path']],array_column($photos,'arquivo_path'));
            sql('DELETE FROM vistorias WHERE id=? AND usuario_id=?',[$id,$own]);
            foreach (array_unique($paths) as $path) sql('INSERT INTO limpeza_arquivos (arquivo_path) VALUES (?)',[$path]);
            db()->commit();
            deleteFilesAfterCommit($paths);
            reply(['ok'=>true]);
        }
        if ($method==='DELETE' && isset($match[2])) {
            // Apaga somente a versão escolhida no histórico.
            if (empty($match[3])) fail(400,'Escolha a foto que deseja excluir.');
            db()->beginTransaction();
            sql('SELECT id FROM vistorias WHERE id=? FOR UPDATE',[$id])->fetch();
            $old=sql('SELECT arquivo_path FROM vistoria_fotos WHERE id=? AND vistoria_id=? AND posicao_chave=?',[$match[3],$id,$match[2]])->fetch();
            if (!$old) { db()->rollBack(); fail(404,'Foto não encontrada.'); }
            sql('DELETE FROM vistoria_fotos WHERE id=?',[$match[3]]);
            sql('INSERT INTO limpeza_arquivos (arquivo_path) VALUES (?)',[$old['arquivo_path']]);
            $keys=sql('SELECT posicao_chave FROM vistoria_fotos WHERE vistoria_id=?',[$id])->fetchAll(PDO::FETCH_COLUMN);
            sql('UPDATE vistorias SET status=?,updated_at=UTC_TIMESTAMP() WHERE id=?',[statusFor($keys),$id]); db()->commit();
            deleteFilesAfterCommit([$old['arquivo_path']]);
            reply(['ok'=>true]);
        }
        if (($method==='POST' || $method==='PUT') && isset($match[2]) && empty($match[3])) {
            // PHP não interpreta multipart PUT nativamente. O proxy envia POST para fotos.
            $position=$match[2]; $p=positions(); if (!in_array($position,$p['all'],true)) fail(400,'Posição inválida.');
            $file=saveFile('foto',true); db()->beginTransaction();
            sql('SELECT id FROM vistorias WHERE id=? AND usuario_id=? FOR UPDATE',[$id,$own])->fetch();
            // Nova versão entra no histórico; as anteriores não são apagadas.
            sql('INSERT INTO vistoria_fotos (id,vistoria_id,posicao_chave,tipo,arquivo_path,com_metadados) VALUES (?,?,?,?,?,?)', [uuid(),$id,$position,in_array($position,$p['main'],true)?'principal':'adicional',$file,($_POST['metadados'] ?? '')==='1'?1:0]);
            sql('DELETE FROM limpeza_arquivos WHERE arquivo_path=?',[$file]);
            $keys=sql('SELECT posicao_chave FROM vistoria_fotos WHERE vistoria_id=?',[$id])->fetchAll(PDO::FETCH_COLUMN);
            sql('UPDATE vistorias SET status=?,updated_at=UTC_TIMESTAMP() WHERE id=?',[statusFor($keys),$id]); db()->commit();
            reply(['ok'=>true]);
        }
    }
    fail(404,'Operação não encontrada.');
} catch (Throwable $error) {
    if (isset($GLOBALS) && isset($error)) { try { if (db()->inTransaction()) db()->rollBack(); } catch (Throwable) {} }
    // Não expor detalhes, credenciais, conteúdo do CRLV ou tokens em logs/resposta.
    fail(500,'O serviço não conseguiu concluir a operação.');
}
