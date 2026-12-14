<?php
declare(strict_types=1);
// Valores fictícios de teste, nunca credenciais reais.
$mode = $argv[1] ?? '';
if ($mode === 'constant') {
    define('VISTORIA_API_KEY', 'test-only-constant');
    putenv('VISTORIA_API_KEY=test-only-environment');
    $expected = 'test-only-constant';
} elseif ($mode === 'empty') {
    define('VISTORIA_API_KEY', '');
    putenv('VISTORIA_API_KEY=test-only-environment');
    $expected = 'test-only-environment';
} elseif ($mode === 'environment') {
    putenv('VISTORIA_API_KEY=test-only-environment');
    $expected = 'test-only-environment';
} else {
    exit(2);
}
require __DIR__.'/bootstrap.php';
if (config('VISTORIA_API_KEY') !== $expected) {
    fwrite(STDERR, "Configuração de chave falhou.\n");
    exit(1);
}
echo "Configuração de chave verificada.\n";