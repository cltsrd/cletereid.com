<?php
// Starts a Stripe payment for the photo prints in the cart. Called by initPrints() in script.js.
// Stripe collects the card and shipping address on its own page, so neither ever touches this site.
//
// The Stripe key is NOT in this project, because the code is public. It's in stripe-config.php,
// one folder above the site, where visitors can't reach it:  <?php return ["secret_key" => "..."];

header("Content-Type: application/json");
header("Cache-Control: no-store");

function fail($status, $log = "") {
    if ($log !== "") error_log("checkout.php: " . $log);
    http_response_code($status);
    echo json_encode(["error" => true]);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") fail(405);

// What customers are charged, in cents. Also shown in prints/index.html (the intro and the price cards)
// and script.js, so change all three.
$prices = [
    "framed" => ["8x12" => 15500, "12x18" => 22500],
    "unframed" => ["8x12" => 5500, "12x18" => 9900],
];

$framed_sizes = ["8x12" => "15.5x19.5 in", "12x18" => "19.5x25.5 in"];

// The cart is a list of prints: [{"photo": "waffles", "finish": "framed", "size": "8x12", "quantity": 1}]
$cart = json_decode(is_string($_POST["cart"] ?? null) ? $_POST["cart"] : "", true);
if (!is_array($cart) || count($cart) < 1 || count($cart) > 100) fail(400);

$line_items = [];
$summary = [];
foreach ($cart as $item) {
    if (!is_array($item)) fail(400);
    $photo = $item["photo"] ?? null;
    $finish = $item["finish"] ?? null;
    $size = $item["size"] ?? null;
    $quantity = $item["quantity"] ?? null;
    if (!is_string($photo) || !is_string($finish) || !is_string($size) || !is_int($quantity)) fail(400);
    if (!isset($prices[$finish][$size]) || $quantity < 1 || $quantity > 10) fail(400);

    // A photo is for sale if its web images exist
    if (!preg_match('/^[a-z]+(_[0-9]+)?$/D', $photo) || !is_file(__DIR__ . "/images/prints/web/{$photo}_framed.webp")) fail(400);

    // storefront_4 becomes "Storefront No. 4"
    $title = ucfirst(str_replace("_", " No. ", $photo));
    $size_label = "$size in";

    $line_items[] = [
        "quantity" => $quantity,
        "price_data" => [
            "currency" => "usd",
            "unit_amount" => $prices[$finish][$size],
            "tax_behavior" => "exclusive", // tax is added on top of the price
            "product_data" => [
                "tax_code" => "txcd_99999999", // Stripe's code for general physical goods
                "name" => "$title ($size_label, $finish)",
                "description" => $finish === "framed"
                    ? "Deep matte giclée print with a white mat, rounded black frame and non-glare acrylic. Framed size: {$framed_sizes[$size]}."
                    : "Deep matte giclée print. No mat or frame.",
                "images" => ["https://cletereid.com/images/prints/web/{$photo}" . ($finish === "framed" ? "_framed" : "") . ".webp"],
            ],
        ],
    ];
    $summary[] = "$quantity x $title ($size_label, $finish)";
}

// The short version of the order, for the payment in the Stripe dashboard. The full list is there too.
$summary = implode(" + ", $summary);
if (strlen($summary) > 500) $summary = substr($summary, 0, 480) . "... (see full order)";

$config_file = dirname(__DIR__) . "/stripe-config.php";
$config = is_file($config_file) ? require $config_file : [];
$secret_key = is_array($config) ? trim($config["secret_key"] ?? "") : "";
if (!preg_match('/^(sk|rk)_(test|live)_/', $secret_key)) fail(500, "no Stripe key found in stripe-config.php");

// Testing on this computer comes back to this computer. Everything else goes to the real site.
$host = $_SERVER["HTTP_HOST"] ?? "";
$site = preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/D', $host) ? "http://$host" : "https://cletereid.com";

$order = [
    "mode" => "payment",
    "line_items" => $line_items,
    // Stripe works out sales tax from the shipping address, but only for states added to the
    // tax registrations in the Stripe dashboard (just Georgia for now). Everyone else pays no tax.
    "automatic_tax" => ["enabled" => "true"],
    "shipping_address_collection" => ["allowed_countries" => ["US"]],
    "shipping_options" => [["shipping_rate_data" => [
        "type" => "fixed_amount",
        "fixed_amount" => ["amount" => 0, "currency" => "usd"],
        "display_name" => "Free US shipping",
        "tax_behavior" => "exclusive",
    ]]],
    "payment_intent_data" => ["description" => $summary],
    "success_url" => "$site/prints/thanks.html",
    "cancel_url" => "$site/prints/",
];

$request = curl_init("https://api.stripe.com/v1/checkout/sessions");
curl_setopt_array($request, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query($order),
    CURLOPT_HTTPHEADER => ["Authorization: Bearer $secret_key", "Stripe-Version: 2024-06-20"],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
]);
$response = curl_exec($request);
if ($response === false) fail(502, "couldn't reach Stripe: " . curl_error($request));

$session = json_decode($response, true);
if (empty($session["url"])) fail(502, "Stripe said: " . ($session["error"]["message"] ?? "unknown error"));

echo json_encode(["url" => $session["url"]]);
