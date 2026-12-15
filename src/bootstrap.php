<?php
declare(strict_types=1);

$isHttps = ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'
    || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');

function csp_nonce(): string
{
    static $nonce = null;
    if ($nonce === null) {
        $nonce = base64_encode(random_bytes(16));
    }
    return $nonce;
}

if (PHP_SAPI !== 'cli') {
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: private, no-cache');
    header('Vary: HX-Request, Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site');

    $nonce = csp_nonce();
    $csp = implode('; ', [
        "default-src 'self'",
        "script-src 'nonce-{$nonce}' 'strict-dynamic' 'report-sample'",
        "style-src 'self' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
    ]);
    header('Content-Security-Policy: ' . $csp);
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(), geolocation=(), microphone=()');
    header('Cross-Origin-Opener-Policy: same-origin-allow-popups');
    header('Cross-Origin-Resource-Policy: same-origin');
    if ($isHttps) {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    }

    $fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
    if ($fetchSite !== '' && !in_array($fetchSite, ['same-origin', 'none'], true)) {
        $fetchMode = $_SERVER['HTTP_SEC_FETCH_MODE'] ?? '';
        $fetchDest = $_SERVER['HTTP_SEC_FETCH_DEST'] ?? '';
        $isSafeNav = $fetchSite === 'cross-site'
            && $fetchMode === 'navigate'
            && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET'
            && !in_array($fetchDest, ['object', 'embed'], true);
        if (!$isSafeNav) {
            http_response_code(403);
            exit('Permintaan ditolak.');
        }
    }
}

session_cache_limiter('');
session_start([
    'name'            => $isHttps ? '__Host-dg_session' : 'dg_session',
    'cookie_path'     => '/',
    'cookie_httponly' => true,
    'cookie_samesite' => 'Lax',
    'cookie_secure'   => $isHttps,
]);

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

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function verify_csrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
    if (!is_string($sent) || !hash_equals(csrf_token(), $sent)) {
        http_response_code(419);
        exit('Sesi kedaluwarsa. Muat ulang halaman.');
    }
}

$repo = new DecisionRepository(db());
