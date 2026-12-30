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

        if (!$isShop) {
            foreach (['type', 'description', 'topic', 'section', 'label'] as $field) {
                if (isset($item->$field) && !is_string($item->$field)) {
                    invalid("$row.$field", 'Expected a string.');
                }
            }
        }

        if ($file === '_data/links.json' && isset($item->topic) &&
            (!preg_match('/^[a-z0-9-]+$/D', $item->topic) ||
             !is_file(__DIR__ . '/../../content-' . $item->topic . '.html'))) {
            invalid("$row.topic", 'No corresponding content page found.');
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
validateList('_data/hypno.json', false);

// New data collections can be appended in any order. Liquid sorts the listings.
function dataFile(string $key, bool $isList = true): mixed {
    $file = "_data/$key.json";
    $text = file_get_contents(__DIR__ . '/../../' . $file);
    if ($text === false) invalid($file, 'Cannot read file.');
    try { $json = json_decode($text, false, 512, JSON_THROW_ON_ERROR); }
    catch (JsonException $e) { invalid($file, $e->getMessage()); }
    if ($isList ? !is_array($json) : !is_object($json)) invalid($file, 'Unexpected JSON structure.');
    return $json;
}
function required(mixed $row, array $fields, string $where): void {
    if (!is_object($row)) invalid($where, 'Expected an object.');
    foreach ($fields as $field) {
        $s = $row->$field ?? null;
        if (!is_string($s) || trim($s)==='') invalid("$where.$field",'Text is required.');
    }
}
$pages=dataFile('pages',false);
foreach (['shops','hypno','travel','other','updates','about'] as $name) {
    $fields=in_array($name,['shops','hypno','travel','other'],true)?['title','search','description']:['title'];
    required($pages->$name??null,$fields,"pages.json.$name");
}
labels($pages->hypno->formats??null,'pages.json.hypno.formats');
labels($pages->hypno->notes??null,'pages.json.hypno.notes');
$row='pages.json.travel';
$t=$pages->travel;
if (($t->topic??null)!=='travel') invalid($row,'Expected topic travel.');
labels($t->filters??null,"$row.filters",true);
if (count($t->filters)!==2) invalid($row,'Expected titles for events and clubs.');
required($t,['browse','country','allCountries','labelTitle','labelNote'],$row);
required($t->eventFilters??null,['all','social','both','nsfw'],"$row.eventFilters");
required($t->labelGuide??null,['social','both','nsfw'],"$row.labelGuide");
$topics=[];
foreach (dataFile('topics') as $i=>$t) {
    $row="topics.json[$i]";
    required($t,['topic','title','description','summary'],$row);
    if ($t->topic==='travel' || !preg_match('/^[a-z0-9-]+$/D',$t->topic) || isset($topics[$t->topic]) ||
        !is_file(__DIR__.'/../../content-'.$t->topic.'.html')) invalid($row,'Unknown or duplicate topic.');
    if (isset($t->sectionOrder)) labels($t->sectionOrder,"$row.sectionOrder");
    $topics[$t->topic]=true;
}
foreach (['stays','diy','settings','community'] as $name) {
    if (!isset($topics[$name])) invalid('topics.json',"Missing $name topic.");
}
$seen=[];
foreach (['links','events','clubs','recipes'] as $name) {
    $list=dataFile($name);
    foreach ($list as $i=>$item) {
        $row="_data/$name.json[$i]";
        required($item,['name','url'],$row);
        $url=addressKey($item->url,"$row.url");
        if (isset($seen[$url])) invalid($row,'URL already listed at '.$seen[$url]);
        $seen[$url]=$row;
        if ($name==='links' && !isset($topics[$item->topic??'community'])) invalid($row,'Topic missing in topics.json.');
        foreach (['city','description','series','sourceTitle','credit','notice'] as $key) {
            if (isset($item->$key)) required($item,[$key],$row);
        }
        if (isset($item->aliases)) labels($item->aliases,"$row.aliases");
        if ($name==='events' && property_exists($item,'labels')) {
            labels($item->labels,"$row.labels");
            if (array_diff($item->labels,['Social','NSFW'])) invalid("$row.labels",'Use Social, NSFW or both.');
        }
        if (isset($item->country) && (!is_string($item->country) || !preg_match('/^[A-Z]{2}$/D',$item->country))) invalid($row,'Use two uppercase country letters or omit country.');
        if ($name==='recipes') {
            required($item,['author','description','section'],$row);
            if (!is_array($item->ingredients??null) || !$item->ingredients) invalid($row,'At least one ingredient required.');
            foreach ($item->ingredients as $j=>$part) required($part,['name','amount'],"$row.ingredients[$j]");
            labels($item->steps??null,"$row.steps",true);
        }
    }
    if ($name!=='links') printf("OK. %s — %d items.\n",$name,count($list));
}
$ids=[];
foreach (dataFile('settings') as $i=>$device) {
    $row="settings.json[$i]";
    required($device,['id','name','description'],$row);
    if (isset($ids[$device->id])) invalid($row,'Duplicate preset ID.');
    $ids[$device->id]=true;
    if (!is_array($device->groups??null) || !$device->groups) invalid($row,'At least one settings group required.');
    foreach ($device->groups as $g) {
        required($g,['title'],$row);
        if (!is_object($g->values??null) || !(array)$g->values) invalid($row,'Expected named settings.');
        foreach ($g->values as $label=>$value) if (!is_scalar($value) || trim((string)$label)==='') invalid($row,'Use a name and a single value for each setting.');
    }
}
required($pages->about,['heading','intro'],'pages.json.about');
foreach ($pages->about->sections as $block) {
    required($block,['title'],'pages.json.about.sections');
    labels($block->paragraphs??null,'pages.json.about.sections.paragraphs',true);
}
required($pages->contribute,['title','shops','other','report','notice'],'pages.json.contribute');
$contacts=$pages->contribute->contacts;
if (!is_array($contacts)) invalid('pages.json','Expected a contacts list.');
if (isset($pages->about->credit)) $contacts[]=$pages->about->credit;
foreach ($contacts as $person) {
    required($person,['name','url'],'pages.json contact');
    addressKey($person->url,'pages.json contact');
}
foreach (dataFile('history') as $record) required($record,['date','text'],'history.json');
