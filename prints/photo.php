<?php
// The photo prints page, with one photo's name and picture in its link preview.
// The Share button links here, like photo.php?krispy, and script.js opens that photo.

$page = file_get_contents(__DIR__ . "/index.html");

// Apps like Facebook add their own bits after the name, so only the first part counts
$photo = preg_split("/[&=]/", $_SERVER["QUERY_STRING"] ?? "")[0];

// Each photo's name and description are already on its button in index.html
$button = '/data-photo="' . preg_quote($photo, "/") . '" data-title="([^"]+)" data-alt="([^"]+)"/';

if ($photo !== "" && preg_match($button, $page, $match)) {
    $site = "https://cletereid.com";
    $preview = [
        "og:title" => "$match[1] | Photo Print by Clete Reid",
        "og:description" => "$match[2]. Two sizes, framed or unframed, with free US shipping.",
        "og:url" => "$site/prints/photo.php?$photo",
        "og:image" => "$site/images/prints/previews/$photo.jpg",
    ];
    foreach ($preview as $name => $value) {
        $page = preg_replace_callback(
            '/(<meta property="' . $name . '" content=")[^"]*/',
            fn($tag) => $tag[1] . $value,
            $page
        );
    }
}

echo $page;
