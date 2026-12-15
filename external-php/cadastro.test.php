<?php
declare(strict_types=1);
// Executa os blocos reais de cadastro, login e aprovação contra contas em memória,
// sem credenciais, sem MySQL e sem tocar na produção.
$source = (string)file_get_contents(__DIR__.'/public/index.php');
function block(string $source, string $start, string $end): string {
    $offset = strpos($source, $start);
    $finish = $offset === false ? false : strpos($source, $end, $offset);
    if ($offset === false || $finish === false) throw new RuntimeException('Missing endpoint');
    return substr($source, $offset, $finish - $offset);
}
$entrada = block($source, "    if (\$method === 'POST' && \$path === '/auth/register') {", '    if (!$token ||');
$decisao = block($source, "    if (\$method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/(aprovar|recusar)", "    if (\$method==='POST' && preg_match('#^/contas/([a-f0-9-]{36})/email");
final class EndpointResult extends RuntimeException {
    public function __construct(public int $status, public mixed $value) { parent::__construct('Endpoint result'); }
}
function reply(mixed $value): never { throw new EndpointResult(200, $value); }
function fail(int $code, string $message): never { throw new EndpointResult($code, $message); }
function body(): array { return $GLOBALS['input']; }
function field(array $data, string $name, int $max, bool $required = false): string { return (string)($data[$name] ?? ''); }
function emailValido(string $email): bool { return filter_var($email, FILTER_VALIDATE_EMAIL) !== false; }
function uuid(): string { return sprintf('%08d-0000-4000-8000-000000000000', count($GLOBALS['contas']) + 1); }
function sql(string $query, array $params = []): object {
    $contas = &$GLOBALS['contas']; $result = false;
    if (str_starts_with($query, 'INSERT INTO usuarios')) {
        if (!str_contains($query, 'VALUES (?,?,?,0,?,0)')) throw new RuntimeException('Sign-up must create a pending client');
        $contas[$params[0]] = ['id'=>$params[0], 'usuario'=>$params[1], 'senha_hash'=>$params[2], 'aprovado'=>0, 'tipo'=>$params[3]];
    } elseif (str_starts_with($query, 'UPDATE usuarios SET aprovado=1')) $contas[$params[0]]['aprovado'] = 1;
    elseif (str_starts_with($query, 'DELETE FROM usuarios')) unset($contas[$params[0]]);
    elseif (str_contains($query, 'WHERE LOWER(usuario)=?')) { foreach ($contas as $c) if ($c['usuario'] === $params[0]) $result = $c; }
    elseif (str_contains($query, 'WHERE id=? AND ativo=1 AND aprovado=0')) $result = isset($contas[$params[0]]) && !$contas[$params[0]]['aprovado'];
    return new class($result) { public function __construct(private mixed $row) {} function fetch(): mixed { return $this->row; } };
}
function callEndpoint(string $code, string $method, string $path, array $input = [], bool $admin = true): EndpointResult {
    $api = true; $token = str_repeat('a', 64); $user = ['id'=>'admin', 'admin'=>$admin]; $GLOBALS['input'] = $input;
    try { eval($code); } catch (EndpointResult $result) { return $result; }
    return new EndpointResult(0, null);
}
function check(bool $ok, string $message): void { if (!$ok) throw new RuntimeException($message); }
$GLOBALS['contas'] = [];
$dados = ['email'=>'Novo@Exemplo.com', 'senha'=>'segredo1'];
check(callEndpoint($entrada, 'POST', '/auth/register', ['email'=>'x', 'senha'=>'segredo1'])->status === 422, 'Invalid e-mail must be refused');
check(callEndpoint($entrada, 'POST', '/auth/register', ['email'=>'a@b.com', 'senha'=>'123'])->status === 422, 'Short password must be refused');
check(callEndpoint($entrada, 'POST', '/auth/register', $dados)->status === 200, 'Sign-up with e-mail and password must be accepted');
$id = array_key_first($GLOBALS['contas']);
check(callEndpoint($entrada, 'POST', '/auth/register', $dados)->status === 409, 'Repeated e-mail must be refused');
$espera = callEndpoint($entrada, 'POST', '/auth/login', $dados);
check($espera->status === 403 && $espera->value === 'Seu cadastro aguarda a aprovação do administrador.', 'Pending account must not log in');
check(callEndpoint($entrada, 'POST', '/auth/login', ['email'=>'novo@exemplo.com', 'senha'=>'errada'])->status === 401, 'Wrong password must not reveal the pending state');
check(callEndpoint($decisao, 'POST', "/contas/$id/aprovar", [], false)->status === 403, 'Only administrators approve');
check(callEndpoint($decisao, 'POST', "/contas/$id/aprovar")->status === 200, 'Administrator approves the sign-up');
$entrou = callEndpoint($entrada, 'POST', '/auth/login', $dados);
check($entrou->status === 200 && strlen($entrou->value['token']) === 64, 'Approved account must log in');
check(callEndpoint($decisao, 'POST', "/contas/$id/recusar")->status === 404, 'An approved account cannot be refused');
callEndpoint($entrada, 'POST', '/auth/register', ['email'=>'outro@exemplo.com', 'senha'=>'segredo1']);
$outro = array_key_last($GLOBALS['contas']);
check(callEndpoint($decisao, 'POST', "/contas/$outro/recusar")->status === 200 && !isset($GLOBALS['contas'][$outro]), 'Refusal removes the pending sign-up');
check(callEndpoint($entrada, 'POST', '/auth/login', ['email'=>'outro@exemplo.com', 'senha'=>'segredo1'])->status === 401, 'Refused sign-up cannot log in');
echo "12 sign-up approval checks passed.\n";
