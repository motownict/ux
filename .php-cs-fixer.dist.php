<?php

declare(strict_types=1);

use PhpCsFixer\Config;
use PhpCsFixer\Finder;

return (new Config())
    ->setRiskyAllowed(true)
    ->setRules([
        '@Symfony' => true,
        '@Symfony:risky' => true,
        'declare_strict_types' => true,
    ])
    ->setFinder(
        Finder::create()
            ->in(__DIR__.'/src')
            ->exclude(['vendor', 'node_modules'])
            ->append([__FILE__])
    );
