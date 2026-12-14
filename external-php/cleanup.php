<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/bootstrap.php';
try {
    cleanFiles(); sql('DELETE FROM sessoes WHERE expires_at < UTC_TIMESTAMP()'); sql('DELETE FROM tentativas_login WHERE bloqueado_ate < UTC_TIMESTAMP() - INTERVAL 1 DAY');
    echo "Limpeza concluída.\n";
} catch (Throwable) { fwrite(STDERR,"Não foi possível executar a limpeza.\n"); exit(1); }
