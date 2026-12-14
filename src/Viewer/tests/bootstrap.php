<?php

declare(strict_types=1);

// The package is tested from the monorepo (dependencies in the root vendor/) or on its own (its own vendor/).
foreach ([__DIR__.'/../vendor/autoload.php', __DIR__.'/../../../vendor/autoload.php'] as $autoload) {
    if (is_file($autoload)) {
        require $autoload;

        return;
    }
}

throw new RuntimeException('Run "composer install" in the package or in the monorepo root first.');
