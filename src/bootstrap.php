<?php

declare(strict_types=1);

header('Content-Type: text/html; charset=utf-8');
header('Vary: HX-Request');
session_start();

$config = require __DIR__ . '/../config/config.php';
date_default_timezone_set($config['app']['timezone']);

require __DIR__ . '/database.php';
require __DIR__ . '/helpers.php';
require __DIR__ . '/DecisionRepository.php';

function db(): PDO
{
    static $pdo = null;
    global $config;

    if ($pdo === null) {
        try {
            $pdo = make_pdo($config['db']);
        } catch (PDOException $e) {
            error_log('DB connection failed: ' . $e->getMessage());
            http_response_code(500);
            exit('<p>Gagal terhubung ke database. '
                . 'Cek konfigurasi database dan pastikan PostgreSQL berjalan.'
                . ($config['app']['debug'] ? '<br><small>' . e($e->getMessage()) . '</small>' : '')
                . '</p>');
        }
    }
    return $pdo;
}

$repo = new DecisionRepository(db());
