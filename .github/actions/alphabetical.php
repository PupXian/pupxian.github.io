<?php
declare(strict_types=1);
// Called by the existing Alphabetical workflow. Run locally with PHP 8.1+.
function invalid(string $message): never {
    fwrite(STDERR, "_data/shops.json — $message\n");
    exit(1);
}
function strings(mixed $values, string $where, bool $required=false): void {
    if (!is_array($values) || !array_is_list($values) || ($required && !$values)) {
        invalid("$where must be an array" . ($required ? " with at least one entry." : "."));
    }
    $seen = [];
    foreach ($values as $text) {
        if (!is_string($text) || trim($text)==='' || trim($text)!==$text) {
            invalid("$where must contain non-empty strings without leading or trailing spaces.");
        }
        if (isset($seen[strtolower($text)])) invalid("$where contains a duplicate item.");
        $seen[strtolower($text)] = true;
    }
}
$file = __DIR__ . '/../../_data/shops.json';
if (!is_readable($file)) invalid("File missing or unreadable.");
try {
    $shops = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
} catch (JsonException $error) {
    invalid("Invalid JSON. " . $error->getMessage());
}
if (!is_array($shops) || !$shops) invalid("Expected a non-empty array of shops.");
$last = null;
$urls = [];
$categories = [];
foreach ($shops as $i => $shop) {
    $row = "Entry " . ($i+1);
    if (!is_object($shop)) invalid("$row must be a shop object.");
    foreach (['name','url'] as $field) {
        if (!is_string($shop->$field ?? null) || trim($shop->$field)==='' || trim($shop->$field)!==$shop->$field) {
            invalid("$row requires a non-empty $field without leading or trailing spaces.");
        }
    }
    $name = $shop->name;
    if ($last !== null && strnatcasecmp($last,$name)>0) invalid("$name must come before $last.");
    $last = $name;
    $parts = parse_url($shop->url);
    if (!filter_var($shop->url, FILTER_VALIDATE_URL) || empty($parts['host']) ||
        !in_array(strtolower($parts['scheme']??''),['http','https'],true) || isset($parts['user']) || isset($parts['pass'])) {
        invalid("$name requires a complete HTTP or HTTPS address.");
    }
    $host = preg_replace('/^www\./i','',strtolower($parts['host']));
    $key = strtolower($parts['scheme']).'://'.$host;
    if (isset($parts['port']) && !(($parts['port']===80 && $parts['scheme']==='http') || ($parts['port']===443 && $parts['scheme']==='https'))) $key .= ':'.$parts['port'];
    $key .= $parts['path']??'';
    if (isset($parts['query'])) $key .= '?'.$parts['query'];
    if (isset($parts['fragment'])) $key .= '#'.$parts['fragment'];
    $key = preg_replace('~/\z~', '', $key);
    if (isset($urls[$key])) invalid("$name shares a URL with {$urls[$key]}. Use multiple categories or aliases in one object.");
    $urls[$key] = $name;
    strings($shop->categories??null,"$name categories",true);
    strings($shop->countries??null,"$name countries");
    foreach ($shop->categories as $label) {
        $fold = strtolower($label);
        if (isset($categories[$fold]) && $categories[$fold]!==$label) invalid("Use the existing spelling {$categories[$fold]} instead of $label.");
        $categories[$fold] = $label;
    }
    foreach ($shop->countries as $code) {
        if (!preg_match('/^[A-Z]{2}$/D',$code)) invalid("$name has an invalid country label. Use two uppercase letters.");
    }
    foreach (['aliases','tags'] as $field) {
        if (property_exists($shop,$field)) strings($shop->$field,"$name $field");
    }
}
printf("OK. %d shop URLs across %d categories.\n",count($shops),count($categories));
