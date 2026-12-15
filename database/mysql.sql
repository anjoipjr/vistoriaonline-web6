-- MySQL 8.0+. Execute no servidor externo. Não contém credenciais.
CREATE TABLE IF NOT EXISTS usuarios (
 id CHAR(36) PRIMARY KEY,
 usuario VARCHAR(50) NOT NULL UNIQUE,
 email VARCHAR(254) NULL UNIQUE,
 senha_hash VARCHAR(255) NOT NULL,
 ativo BOOLEAN NOT NULL DEFAULT TRUE,
 admin TINYINT(1) NOT NULL DEFAULT 0,
 tipo VARCHAR(20) NOT NULL DEFAULT 'cliente',
 aprovado TINYINT(1) NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS vistorias (
 id CHAR(36) PRIMARY KEY,
 usuario_id CHAR(36) NOT NULL,
 link_publico CHAR(48) NULL UNIQUE,
 link_expira_em DATETIME NULL,
 analise VARCHAR(20) NULL,
 responsavel_id CHAR(36) NULL,
 placa VARCHAR(10) NOT NULL,
 marca VARCHAR(80) NOT NULL,
 modelo VARCHAR(150) NOT NULL,
 ano_fabricacao SMALLINT UNSIGNED NULL,
 ano_modelo SMALLINT UNSIGNED NULL,
 cor VARCHAR(40) NULL,
 chassi VARCHAR(17) NULL,
 renavam VARCHAR(20) NULL,
 combustivel VARCHAR(50) NULL,
 km BIGINT UNSIGNED NULL,
 cambio VARCHAR(30) NULL,
 retrovisor VARCHAR(30) NULL,
 vidros VARCHAR(30) NULL,
 observacoes TEXT NULL,
 ocultas TEXT NULL,
 valor_fipe DECIMAL(12,2) NULL,
 valor_venda DECIMAL(12,2) NULL,
 documento_path VARCHAR(500) NOT NULL,
 status ENUM('aguardando_fotos','em_andamento','principais_completas','concluida') NOT NULL DEFAULT 'aguardando_fotos',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_vistoria_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
 INDEX idx_vistoria_usuario_data (usuario_id, created_at),
 INDEX idx_vistoria_placa (placa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS vistoria_fotos (
 id CHAR(36) PRIMARY KEY,
 vistoria_id CHAR(36) NOT NULL,
 posicao_chave VARCHAR(50) NOT NULL,
 tipo ENUM('principal','adicional') NOT NULL,
 arquivo_path VARCHAR(500) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 com_metadados TINYINT(1) NOT NULL DEFAULT 0,
 CONSTRAINT fk_foto_vistoria FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE,
 INDEX idx_foto_posicao (vistoria_id, posicao_chave, uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS vistoria_documentos (
 id CHAR(36) PRIMARY KEY,
 vistoria_id CHAR(36) NOT NULL,
 arquivo_path VARCHAR(500) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_doc_vistoria FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE,
 INDEX idx_doc_vistoria (vistoria_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS limpeza_arquivos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 arquivo_path VARCHAR(500) NOT NULL,
 tentativas INT UNSIGNED NOT NULL DEFAULT 0,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Criar apenas as duas contas autorizadas com hashes Argon2id/bcrypt gerados no servidor.
-- Sem inscrição pública. Sessões e datas são geradas pelo servidor, nunca pelo cliente.

CREATE TABLE IF NOT EXISTS sessoes (
 token_hash CHAR(64) PRIMARY KEY,
 usuario_id CHAR(36) NOT NULL,
 expires_at TIMESTAMP NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_sessao_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
 INDEX idx_sessao_usuario (usuario_id),
 INDEX idx_sessao_expira (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS tentativas_login (
 chave CHAR(64) PRIMARY KEY,
 tentativas INT UNSIGNED NOT NULL DEFAULT 0,
 bloqueado_ate TIMESTAMP NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crlv_importacoes (
        id CHAR(36) PRIMARY KEY, usuario_id CHAR(36) NOT NULL,
        campos JSON NOT NULL, qr_imagem MEDIUMTEXT NOT NULL, qr_texto TEXT NOT NULL,
        nome_arquivo VARCHAR(255) NOT NULL, arquivo_path VARCHAR(500) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_crlv_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
        INDEX idx_crlv_usuario_data (usuario_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS pedidos (
 id CHAR(36) PRIMARY KEY,
 vistoria_id CHAR(36) NOT NULL,
 fotos TEXT NOT NULL,
 itens TEXT NULL,
 quantidade INT UNSIGNED NOT NULL,
 valor_unitario DECIMAL(10,2) NOT NULL,
 total DECIMAL(12,2) NOT NULL,
 status ENUM('pendente','pago','finalizado') NOT NULL DEFAULT 'pendente',
 pix_copia_cola TEXT NULL,
 referencia VARCHAR(100) NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 pago_em TIMESTAMP NULL,
 informado_em TIMESTAMP NULL,
 finalizado_em TIMESTAMP NULL,
 CONSTRAINT fk_pedido_vistoria FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE,
 INDEX idx_pedido_vistoria (vistoria_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recuperacao_senha (usuario_id CHAR(36) PRIMARY KEY, codigo_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, tentativas INT NOT NULL DEFAULT 0, token_hash CHAR(64) NULL, token_expira DATETIME NULL, CONSTRAINT fk_rec_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE) ENGINE=InnoDB;
