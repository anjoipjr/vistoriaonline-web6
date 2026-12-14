<?php
// Database Configuration
define('DB_HOST', '187.77.227.205');
define('DB_NAME', 'vistoriaautos-database');
define('DB_USER', 'uservistoriaautos');
define('DB_PASS', 'Acerola@2026');
define('DB_PORT', '3306');
define('DB_CHARSET', 'utf8mb4');

// Preencha somente no servidor PHP com a mesma chave do formulário seguro.
// Não salve o valor privado no repositório. Vazio preserva a configuração atual.
if (!defined('VISTORIA_API_KEY')) define('VISTORIA_API_KEY', 'Q5LDeuMJgidmNOSrXhL8zywegVzLdfjRE5UTQWMtvfs3HIdC');

// Endereço da API usado pela versão no Lovable.
if (!defined('VISTORIA_API_URL')) define('VISTORIA_API_URL', 'https://vistoriaautos.apipainel.com.br/api/index.php');
