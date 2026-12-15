<?php
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

$view = $_GET['view'] ?? 'graveyard';
$view = in_array($view, ['graveyard', 'archive', 'about'], true) ? $view : 'graveyard';
$sort = $_GET['sort'] ?? 'latest';
$sort = array_key_exists($sort, DecisionRepository::SORTS) ? $sort : 'latest';

$status = $view === 'archive' ? 'resurrected' : 'buried';
$items  = $view === 'about' ? [] : $repo->all($status, $sort);
$count  = $view === 'about' ? 0 : count($items);

$editItem = isset($_GET['edit']) ? $repo->find((int) $_GET['edit']) : null;

$flash = $_SESSION['flash'] ?? null;
unset($_SESSION['flash']);

$nav = ['graveyard' => 'Kuburan', 'archive' => 'Hidup lagi', 'about' => 'Tentang'];
$pageTitles = [
    'graveyard' => 'Kuburan | Decision Graveyard',
    'archive'   => 'Hidup lagi | Decision Graveyard',
    'about'     => 'Tentang | Decision Graveyard',
];
$nonce = csp_nonce();
?>
<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($pageTitles[$view]) ?></title>
    <meta name="htmx-config" content='<?= e(json_encode(['noSwap' => [204, 304, '4xx', '5xx'], 'inlineScriptNonce' => $nonce, 'includeIndicatorCSS' => false])) ?>'>
    <meta name="description" content="Tempat istirahat rencana yang hampir jadi.">
    <link rel="icon" href="<?= asset('img/tombstone-rip.webp') ?>">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Special+Elite&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="<?= asset('css/style.css') ?>">
    <script nonce="<?= e($nonce) ?>" src="<?= asset('js/htmx.min.js') ?>" defer></script>
    <script nonce="<?= e($nonce) ?>" src="<?= asset('js/app.js') ?>" defer></script>
</head>
<body hx-headers:inherited='{"X-CSRF-Token": "<?= e(csrf_token()) ?>"}'>

<a class="skip-link visually-hidden" href="#main-content">Lewati ke konten utama</a>

<header class="site-header"
        hx-boost:inherited="true"
        hx-target:inherited="#main-content"
        hx-select:inherited="#main-content"
        hx-swap:inherited="outerSync transition:true"
        hx-sync:inherited="#main-content:replace">
    <div class="wrap site-header__inner">
        <a class="brand" href="index.php">
            <img class="brand__stone" src="<?= asset('img/tombstone-rip.webp') ?>" alt=""<?= img_dims('tombstone-rip.webp') ?>>
            <span class="brand__text">
                <span class="brand__title">Decision Graveyard</span>
                <img class="brand__underline" src="<?= asset('img/underline-red.webp') ?>" alt=""<?= img_dims('underline-red.webp') ?>>
                <span class="brand__tagline">Tempat istirahat rencana yang hampir jadi.</span>
            </span>
        </a>

        <nav class="nav" id="site-nav" aria-label="Utama">
            <ul>
                <?php foreach ($nav as $key => $label): ?>
                    <li><a href="index.php?view=<?= $key ?>"<?= $view === $key ? ' class="is-active" aria-current="page"' : '' ?>><?= $label ?></a></li>
                <?php endforeach; ?>
            </ul>
        </nav>

        <div class="scene" aria-hidden="true">
            <img class="scene__clouds" src="<?= asset('img/clouds.webp') ?>" alt=""<?= img_dims('clouds.webp') ?>>
            <div class="scene__art">
                <img class="scene__hill" src="<?= asset('img/graveyard-scene.webp') ?>" alt=""<?= img_dims('graveyard-scene.webp') ?>>
                <img class="scene__cat" src="<?= asset('img/cat.webp') ?>" alt=""<?= img_dims('cat.webp') ?>>
            </div>
        </div>
    </div>
</header>

<main class="wrap" id="main-content" tabindex="-1" hx-history-elt>

<?php if ($view === 'about'): ?>

    <section class="about" aria-labelledby="about-title">
        <h1 class="section-title" id="about-title">Tentang</h1>
        <div class="about__grid">
            <div class="about__text">
                <p>Setiap orang punya kuburan kecil berisi rencana yang hampir jadi: kursus yang berhenti di video ketiga,
                   langganan gym yang cuma dipakai dua kali, startup yang mati di tahap nama domain.</p>
                <p><strong>Decision Graveyard</strong> adalah tempat untuk mengubur keputusan itu dengan layak,
                   lengkap dengan penyebab kematiannya. Menulisnya membantu kita jujur kenapa sesuatu gagal,
                   dan kadang, sesuatu pantas dibangkitkan lagi.</p>
                <ul class="about__list">
                    <li><strong>Kuburkan</strong> menyimpan keputusan baru ke database.</li>
                    <li><strong>Kuburan</strong> menampilkan semua yang sudah dikubur.</li>
                    <li><strong>Ubah</strong> mengubah tulisan di nisan.</li>
                    <li><strong>Bangkitkan</strong> memindahkannya ke halaman Hidup lagi, tanda rencana itu dijalankan kembali.</li>
                    <li><strong>Lupakan</strong> menghapusnya selamanya.</li>
                </ul>
                <p class="muted">Dibangun dengan HTML5, CSS, JavaScript, HTMX, PHP native, dan PostgreSQL.</p>
            </div>
            <img class="about__art" src="<?= asset('img/shovel.webp') ?>" alt="" fetchpriority="high"<?= img_dims('shovel.webp') ?>>
        </div>
    </section>

<?php else: ?>

    <?php if ($view === 'graveyard'): ?>
        <h1 class="visually-hidden">Kuburan Keputusan</h1>
        <section class="bury" aria-labelledby="bury-title">
            <h2 class="section-title" id="bury-title">Kuburkan keputusan baru</h2>
            <div class="panel">
                <?= view('decision_form', ['mode' => 'create', 'data' => []]) ?>
            </div>
        </section>
    <?php endif; ?>

    <section class="yard" aria-labelledby="yard-title">
        <div class="yard__head">
            <?php if ($view === 'archive'): ?>
                <h1 class="section-title" id="yard-title" tabindex="-1">Bangkit dari kubur</h1>
            <?php else: ?>
                <h2 class="section-title" id="yard-title" tabindex="-1">Di pemakaman</h2>
            <?php endif; ?>
            <?= view('count', ['count' => $count]) ?>

            <form class="sort" method="get" action="index.php">
                <input type="hidden" name="view" value="<?= $view ?>">
                <label for="sort-select">Urutkan:</label>
                <select id="sort-select" name="sort" data-view="<?= $view ?>"
                        hx-get="decisions.php?action=list&amp;view=<?= $view ?>" hx-target="#results" hx-swap="outerMorph transition:true"
                        hx-sync="this:replace">
                    <?php foreach (DecisionRepository::SORTS as $key => $s): ?>
                        <option value="<?= $key ?>"<?= $sort === $key ? ' selected' : '' ?>><?= e($s['label']) ?></option>
                    <?php endforeach; ?>
                </select>
                <noscript><button type="submit" class="btn btn--ghost btn--sm">Terapkan</button></noscript>
            </form>
        </div>

        <?= view('results', ['items' => $items, 'view' => $view]) ?>
    </section>

<?php endif; ?>
</main>

<footer class="site-footer">
    <div class="site-footer__ground" aria-hidden="true"></div>
    <p>Di sini terbaring setiap “nanti aja”.</p>
</footer>

<dialog class="modal" id="modal" aria-labelledby="modal-title" closedby="any"<?= $editItem ? ' open data-server-open' : '' ?>>
    <button class="modal__close" type="button" commandfor="modal" command="request-close" aria-label="Tutup">&times;</button>
    <div id="modal-body">
        <?php if ($editItem): ?>
            <h1 class="modal__title" id="modal-title">Ubah nisan</h1>
            <?= view('decision_form', ['mode' => 'edit', 'data' => $editItem, 'id' => (int) $editItem['id']]) ?>
        <?php endif; ?>
    </div>
</dialog>

<dialog class="modal modal--confirm" id="confirm" aria-labelledby="confirm-title" aria-describedby="confirm-text" closedby="any">
    <img src="<?= asset('img/skull.webp') ?>" alt="" class="confirm__art" loading="lazy" fetchpriority="low"<?= img_dims('skull.webp') ?>>
    <h1 class="modal__title" id="confirm-title">Lupakan selamanya?</h1>
    <p id="confirm-text"></p>
    <form method="dialog" class="confirm__actions">
        <button class="btn btn--ghost" value="cancel" autofocus>Biarkan terkubur</button>
        <button class="btn btn--danger" value="ok">Lupakan</button>
    </form>
</dialog>

<div class="toast-region" role="region" aria-label="Notifikasi">
    <div class="toast" id="toast" popover="manual">
        <span class="toast__text" id="toast-text"></span>
        <button type="button" class="toast__close" popovertarget="toast" popovertargetaction="hide" aria-label="Tutup notifikasi">&times;</button>
    </div>
</div>
<div class="visually-hidden" id="announcer" role="status" aria-live="polite" data-flash="<?= $flash ? e($flash) : '' ?>"></div>

</body>
</html>
