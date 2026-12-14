<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/bootstrap.php';
try {
    db()->exec(file_get_contents(__DIR__.'/mysql.sql'));
    ensurePedidos(); ensureEtapas(); ensureAnalise();
    $name = getenv('NEW_USER_NAME') ?: '';
    $password = getenv('NEW_USER_PASSWORD') ?: '';
    if ($name !== '' || $password !== '') {
        if (mb_strlen($name)<1 || mb_strlen($name)>50 || strlen($password)<8 || strlen($password)>128) throw new RuntimeException('Nome e senha inválidos.');
        $hash=password_hash($password, PASSWORD_DEFAULT);
        sql("INSERT INTO usuarios (id,usuario,senha_hash,admin,tipo) VALUES (?,?,?,1,'admin') ON DUPLICATE KEY UPDATE senha_hash=VALUES(senha_hash),ativo=1,admin=1,tipo='admin'", [uuid(),$name,$hash]);
        echo "Conta autorizada configurada.\n";
    }
    echo "Estrutura MySQL instalada.\n";
} catch (Throwable) { fwrite(STDERR,"Falha na instalação. Verifique o ambiente privado e o acesso MySQL.\n"); exit(1); }
