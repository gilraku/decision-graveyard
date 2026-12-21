<?php
declare(strict_types=1);

function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

const CATEGORIES = [
    'rip'       => ['label' => 'R.I.P. (umum)',      'base' => 'tombstone-rip',    'icon' => null],
    'code'      => ['label' => 'Coding / Startup',   'base' => 'tombstone-cracked', 'icon' => 'icon-code'],
    'laptop'    => ['label' => 'Project / Website',  'base' => 'tombstone-cracked', 'icon' => 'icon-laptop'],
    'rocket'    => ['label' => 'Bisnis / Ambisi',    'base' => 'tombstone-cracked', 'icon' => 'icon-rocket'],
    'fitness'   => ['label' => 'Olahraga',           'base' => 'tombstone-cracked', 'icon' => 'icon-fitness'],
    'book'      => ['label' => 'Membaca',            'base' => 'tombstone-cracked', 'icon' => 'icon-book'],
    'education' => ['label' => 'Belajar / Kuliah',   'base' => 'tombstone-cracked', 'icon' => 'icon-education'],
    'travel'    => ['label' => 'Traveling',          'base' => 'tombstone-cracked', 'icon' => 'icon-travel'],
    'money'     => ['label' => 'Keuangan / Nabung',  'base' => 'tombstone-cracked', 'icon' => 'icon-money'],
    'game'      => ['label' => 'Gaming',             'base' => 'tombstone-cracked', 'icon' => 'icon-game'],
    'movie'     => ['label' => 'Film / Konten',      'base' => 'tombstone-cracked', 'icon' => 'icon-movie'],
    'coffee'    => ['label' => 'Kebiasaan Harian',   'base' => 'tombstone-cracked', 'icon' => 'icon-coffee'],
    'plant'     => ['label' => 'Hobi / Berkebun',    'base' => 'tombstone-cracked', 'icon' => 'icon-plant'],
    'skull'     => ['label' => 'Ide Buruk',          'base' => 'tombstone-skull',  'icon' => null],
    'laurel'    => ['label' => 'Dikenang Terhormat', 'base' => 'tombstone-laurel', 'icon' => null],
    'cross'     => ['label' => 'Klasik (salib)',     'base' => 'tombstone-cross',  'icon' => null],
];

const IMG_DIMS = [
    'cat.webp'               => [132, 148],
    'clouds.webp'            => [122, 87],
    'graveyard-scene.webp'   => [597, 247],
    'icon-book.webp'         => [71, 51],
    'icon-code.webp'         => [64, 45],
    'icon-coffee.webp'       => [55, 63],
    'icon-education.webp'    => [70, 51],
    'icon-fitness.webp'      => [73, 45],
    'icon-game.webp'         => [64, 44],
    'icon-laptop.webp'       => [78, 71],
    'icon-money.webp'        => [53, 63],
    'icon-movie.webp'        => [57, 61],
    'icon-plant.webp'        => [56, 54],
    'icon-rocket.webp'       => [54, 58],
    'icon-travel.webp'       => [65, 60],
    'lantern.webp'           => [102, 125],
    'raven.webp'             => [132, 142],
    'shovel.webp'            => [140, 144],
    'skull.webp'             => [127, 82],
    'tombstone-cracked.webp' => [138, 154],
    'tombstone-cross.webp'   => [121, 174],
    'tombstone-laurel.webp'  => [145, 167],
    'tombstone-rip.webp'     => [151, 151],
    'tombstone-skull.webp'   => [125, 167],
    'underline-red.webp'     => [433, 33],
];

function img_dims(string $filename): string
{
    if (!isset(IMG_DIMS[$filename])) {
        return '';
    }
    [$w, $h] = IMG_DIMS[$filename];
    return ' width="' . $w . '" height="' . $h . '"';
}

function asset(string $path): string
{
    static $versions = [];
    $clean = ltrim($path, '/');
    if (!isset($versions[$clean])) {
        $full = __DIR__ . '/../public/assets/' . $clean;
        $versions[$clean] = is_file($full) ? (string) filemtime($full) : '';
    }
    $url = 'assets/' . $clean;
    return $versions[$clean] !== '' ? $url . '?v=' . $versions[$clean] : $url;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function month_label(?string $date): string
{
    if (!$date) {
        return '—';
    }
    $bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    $d = new DateTimeImmutable($date);
    return $bulan[(int) $d->format('n') - 1] . ' ' . $d->format('Y');
}

function view(string $name, array $vars = []): string
{
    extract($vars, EXTR_SKIP);
    ob_start();
    require __DIR__ . '/views/' . $name . '.php';
    return (string) ob_get_clean();
}

function is_htmx(): bool
{
    return isset($_SERVER['HTTP_HX_REQUEST']);
}

/** @return array{date: string, error: ?string} */
function parse_decision_month(string $value, string $label): array
{
    $today = date('Y-m-01');

    if ($value === '') {
        return ['date' => $today, 'error' => null];
    }

    if (!preg_match('/^(\d{4})-(\d{2})$/', $value, $matches)
        || !checkdate((int) $matches[2], 1, (int) $matches[1])) {
        return ['date' => $today, 'error' => "Pilih bulan dan tahun $label."];
    }

    $date = "{$matches[1]}-{$matches[2]}-01";
    $error = $date > $today ? "Bulan $label tidak boleh setelah bulan ini." : null;

    return ['date' => $date, 'error' => $error];
}

function validate_decision(array $in): array
{
    $title    = trim((string) ($in['title'] ?? ''));
    $cause    = trim((string) ($in['cause_of_death'] ?? ''));
    $category = (string) ($in['category'] ?? 'rip');
    $ym = fn(string $f) => isset($in[$f . '_month'], $in[$f . '_year'])
        ? trim((string) $in[$f . '_year']) . '-' . trim((string) $in[$f . '_month'])
        : trim((string) ($in[$f . '_on'] ?? ''));
    $born = $ym('born');
    $died = $ym('died');

    $errors = [];

    if ($title === '') {
        $errors['title'] = 'Isi nama keputusan atau rencananya.';
    } elseif (mb_strlen($title) > 100) {
        $errors['title'] = 'Nama keputusan maksimal 100 karakter.';
    }

    if ($cause === '') {
        $errors['cause_of_death'] = 'Isi penyebab kematiannya, misalnya “kurang waktu”.';
    } elseif (mb_strlen($cause) > 255) {
        $errors['cause_of_death'] = 'Penyebab kematian maksimal 255 karakter.';
    }

    if (!array_key_exists($category, CATEGORIES)) {
        $category = 'rip';
    }

    $bornResult = parse_decision_month($born, 'mulai');
    $diedResult = parse_decision_month($died, 'berhenti');
    $bornOn = $bornResult['date'];
    $diedOn = $diedResult['date'];
    if ($bornResult['error'] !== null) {
        $errors['born_on'] = $bornResult['error'];
    }
    if ($diedResult['error'] !== null) {
        $errors['died_on'] = $diedResult['error'];
    }
    if (!isset($errors['born_on']) && !isset($errors['died_on']) && $diedOn < $bornOn) {
        $errors['died_on'] = 'Bulan berhenti tidak boleh sebelum bulan mulai.';
    }

    return [[
        'title'          => $title,
        'cause_of_death' => $cause,
        'category'       => $category,
        'born_on'        => $bornOn,
        'died_on'        => $diedOn,
    ], $errors];
}
