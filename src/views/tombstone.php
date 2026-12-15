<?php
/** @var string|null $category */
$cat = CATEGORIES[$category ?? 'rip'] ?? CATEGORIES['rip'];
$lazy = ($eager ?? false) ? '' : ' loading="lazy"';
$baseFile = $cat['base'] . '.webp';
$iconFile = $cat['icon'] ? $cat['icon'] . '.webp' : null;
?>
<div class="tombstone" aria-hidden="true">
    <img class="tombstone__base" src="<?= asset('img/' . $baseFile) ?>" alt=""<?= img_dims($baseFile) ?><?= $lazy ?>>
    <?php if ($iconFile): ?>
        <img class="tombstone__icon" src="<?= asset('img/' . $iconFile) ?>" alt=""<?= img_dims($iconFile) ?><?= $lazy ?>>
    <?php endif; ?>
</div>
