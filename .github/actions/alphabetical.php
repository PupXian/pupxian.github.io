<?php
declare(strict_types=1);
// Used by both the Alphabetical check and the Pages build. Requires PHP 8.1+.
function invalid(string $where, string $message): never {
    fwrite(STDERR, "$where — $message\n");
    exit(1);
}

function labels(mixed $values, string $where, bool $required = false): void {
    if (!is_array($values) || !array_is_list($values) || ($required && !$values)) {
        invalid($where, $required ? 'Expected an array with at least one entry.' : 'Expected an array.');
    }
    $seen = [];
    foreach ($values as $i => $text) {
        if (!is_string($text) || trim($text) === '' || trim($text) !== $text) {
            invalid("{$where}[$i]", 'Expected non-empty text without leading or trailing spaces.');
        }
        $fold = strtolower($text);
        if (isset($seen[$fold])) invalid("{$where}[$i]", "Duplicate label $text.");
        $seen[$fold] = true;
    }
}

function addressKey(string $url, string $where): string {
    $parts = parse_url($url);
    $scheme = strtolower($parts['scheme'] ?? '');
    if (!filter_var($url, FILTER_VALIDATE_URL) || empty($parts['host']) ||
        !in_array($scheme, ['http', 'https'], true) || isset($parts['user']) || isset($parts['pass'])) {
        invalid($where, 'Expected a complete HTTP or HTTPS address without credentials.');
    }
    $host = preg_replace('/^www\./', '', strtolower($parts['host']));
    $key = $scheme . '://' . $host;
    $default = $scheme === 'https' ? 443 : 80;
    if (isset($parts['port']) && $parts['port'] !== $default) $key .= ':' . $parts['port'];
    $key .= $parts['path'] ?? '';
    if (isset($parts['query'])) $key .= '?' . $parts['query'];
    if (isset($parts['fragment'])) $key .= '#' . $parts['fragment'];
    return preg_replace('~/\z~', '', $key);
}

function validateList(string $file, bool $isShop): void {
    $path = __DIR__ . '/../../' . $file;
    if (!is_readable($path)) invalid($file, 'File missing or unreadable.');
    try {
        $items = json_decode(file_get_contents($path), false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        invalid($file, 'Invalid JSON. ' . $error->getMessage());
    }
    if (!is_array($items)) invalid($file, 'Expected an array of objects.');
    if ($isShop && !$items) invalid($file, 'Expected at least one webshop.');

    $last = null;
    $urls = [];
    $categories = [];
    foreach ($items as $i => $item) {
        $row = "{$file}[$i]";
        if (!is_object($item)) invalid($row, 'Expected an object.');
        foreach (['name', 'url'] as $field) {
            $value = $item->$field ?? null;
            if (!is_string($value) || trim($value) === '' || trim($value) !== $value) {
                invalid("$row.$field", 'Expected non-empty text without leading or trailing spaces.');
            }
        }
        $name = $item->name;
        if ($last !== null && strnatcasecmp($last, $name) > 0) invalid("$row.name", "$name must come before $last.");
        $last = $name;
        $key = addressKey($item->url, "$row.url");
        if (isset($urls[$key])) {
            invalid("$row.url", "$name shares a URL with {$urls[$key]}. Combine all categories in one object.");
        }
        $urls[$key] = $name;

        labels($item->categories ?? null, "$row.categories", true);
        foreach ($item->categories as $j => $label) {
            $fold = strtolower($label);
            if (isset($categories[$fold]) && $categories[$fold] !== $label) {
                invalid("$row.categories[$j]", "Use the existing spelling {$categories[$fold]} instead of $label.");
            }
            $categories[$fold] = $label;
        }

        if ($isShop) {
            labels($item->countries ?? null, "$row.countries");
            foreach ($item->countries as $j => $code) {
                if (!preg_match('/^[A-Z]{2}$/D', $code)) invalid("$row.countries[$j]", 'Use two uppercase letters.');
            }
            foreach (['aliases', 'tags'] as $field) {
                if (property_exists($item, $field)) labels($item->$field, "$row.$field");
            }
        }
    }
    printf("OK. %s — %d URLs across %d categories.\n", $file, count($items), count($categories));
}

validateList('_data/shops.json', true);
validateList('_data/links.json', false);
