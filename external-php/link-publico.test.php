<?php
declare(strict_types=1);
// Execute the real endpoint blocks against an in-memory SQL adapter, without
// credentials, production mutations, or a MySQL installation.
$source = (string)file_get_contents(__DIR__.'/public/index.php');
$bootstrap = (string)file_get_contents(__DIR__.'/bootstrap.php');
preg_match('/function diasLink\(mixed \$dias\): int \{[^\n]+\}/', $bootstrap, $days);
if (!isset($days[0])) throw new RuntimeException('Missing validity rule');
eval($days[0]);
function block(string $source, string $start, string $end): string {
    $offset = strpos($source, $start);
    $finish = $offset === false ? false : strpos($source, $end, $offset);
    if ($offset === false || $finish === false) throw new RuntimeException('Missing endpoint');
    return substr($source, $offset, $finish - $offset);
}
$write = block($source, "    if (preg_match('#^/vistorias/([a-f0-9-]{36})/link-publico", "    if (\$method==='GET' && \$path==='/vistorias')");
$read = block($source, "    if (preg_match('#^/publico/([a-f0-9]{48})", '    $token = $api');
final class EndpointResult extends RuntimeException {
    public function __construct(public int $status, public mixed $value) { parent::__construct('Endpoint result'); }
}
function reply(mixed $value): never { throw new EndpointResult(200, $value); }
function fail(int $code, string $message): never { throw new EndpointResult($code, $message); }
function body(): array { return $GLOBALS['input']; }
function record(array $row): array { return $row; }
function publicRecord(array $row): array { return $row; }
function sql(string $query, array $params): object {
    $row = &$GLOBALS['car'];
    if (str_contains($query, 'FROM pedidos')) return new class { function fetch(): bool { return false; } };
    if (str_starts_with($query, 'UPDATE vistorias SET link_publico=NULL')) { $row['link_publico'] = null; $row['link_expira_em'] = null; }
    elseif (str_starts_with($query, 'UPDATE vistorias SET link_publico=?')) { $row['link_publico'] = $params[0]; $row['link_expira_em'] = time() + $params[1] * 86400; }
    $result = $row;
    if (str_contains($query, 'WHERE v.link_publico=?')) $result = $row['link_publico'] === $params[0] && $row['link_expira_em'] > time() ? $row : false;
    if (str_contains($query, 'WHERE id=? AND usuario_id=?')) $result = $row['id'] === $params[0] && $row['usuario_id'] === $params[1] ? $row : false;
    return new class($result) { public function __construct(private mixed $row) {} function fetch(): mixed { return $this->row; } };
}
function callEndpoint(string $code, string $method, string $path, array $input = []): EndpointResult {
    $own = 'owner'; $GLOBALS['input'] = $input;
    try { eval($code); } catch (EndpointResult $result) { return $result; }
    throw new RuntimeException('Endpoint did not reply');
}
function check(bool $ok, string $message): void { if (!$ok) throw new RuntimeException($message); }
$id = '11111111-1111-4111-8111-111111111111';
$path = '/vistorias/'.$id.'/link-publico';
$GLOBALS['car'] = ['id'=>$id, 'usuario_id'=>'owner', 'link_publico'=>null, 'link_expira_em'=>null];
$created = callEndpoint($write, 'POST', $path, ['dias'=>1]);
$old = $created->value['token'];
check($created->status === 200 && preg_match('/^[a-f0-9]{48}$/D', $old) === 1, 'Car without orders must generate a 48-hex link');
check(callEndpoint($read, 'GET', '/publico/'.$old)->status === 200, 'Generated link must open');
$deleted = callEndpoint($write, 'DELETE', $path);
check($deleted->value['token'] === null && $GLOBALS['car']['link_expira_em'] === null, 'Deletion must clear token and expiry');
check(callEndpoint($read, 'GET', '/publico/'.$old)->status === 404, 'Deleted link must fail immediately');
$new = callEndpoint($write, 'POST', $path, ['dias'=>7])->value['token'];
check($new !== $old && preg_match('/^[a-f0-9]{48}$/D', $new) === 1, 'Recreation must issue a different token');
check(callEndpoint($read, 'GET', '/publico/'.$new)->status === 200, 'Recreated link must open');
check(callEndpoint($read, 'GET', '/publico/'.$old)->status === 404, 'Old link must remain invalid after recreation');
$replacement = callEndpoint($write, 'POST', $path, ['dias'=>1])->value['token'];
check($replacement !== $new && callEndpoint($read, 'GET', '/publico/'.$new)->status === 404, 'Replacing a live link must revoke the previous token');
$GLOBALS['car']['link_expira_em'] = time() - 1;
check(callEndpoint($read, 'GET', '/publico/'.$replacement)->status === 404, 'Expired link must fail');
echo "9 public-link lifecycle checks passed.\n";