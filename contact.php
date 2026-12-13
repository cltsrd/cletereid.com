<?php
// Contact form handler - forwards emails to hello@cletereid.com

// Check if form was submitted via POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Location: index.html");
    exit;
}

// Honeypot: bots often fill hidden fields; treat as success without sending
$honeypot = isset($_POST["website"]) ? trim($_POST["website"]) : "";
if ($honeypot !== "") {
    header("Location: thanks.html");
    exit;
}

// script.js adds the number of seconds the form was open. Bots that post straight to
// this file don't send it, and nobody writes a real message in under 3 seconds.
$seconds_open = isset($_POST["seconds_open"]) ? $_POST["seconds_open"] : "";
if (!is_numeric($seconds_open) || $seconds_open < 3) {
    header("Location: index.html?error=not_sent");
    exit;
}

// Get form data. The email is plain text, so nothing needs HTML escaping.
$name = isset($_POST["name"]) ? trim(preg_replace('/\s+/', " ", $_POST["name"])) : "";
$email = isset($_POST["email"]) ? trim($_POST["email"]) : "";
$message = isset($_POST["message"]) ? trim($_POST["message"]) : "";

// Validate required fields
if (empty($name) || empty($email) || empty($message)) {
    header("Location: index.html?error=missing_fields");
    exit;
}

// Validate email format
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header("Location: index.html?error=invalid_email");
    exit;
}

// Prepare email
$to = "hello@cletereid.com";
$subject = "Contact Form Submission from " . (preg_match('/^.{1,60}/us', $name, $short_name) ? $short_name[0] : "a visitor");

// Flag wording that spam bots reuse. These still arrive, in case a real person writes the same thing.
$spam_patterns = [
    '/contact me by email\W+clete reid/iu',
    '/\b(send|add) me\b[^.]{0,40}\b(news|updates)\b/iu',
];
foreach ($spam_patterns as $pattern) {
    if (preg_match($pattern, $message)) {
        $subject = "[Possible spam] " . $subject;
        break;
    }
}

$email_message = "Name: " . $name . "\n";
$email_message .= "Email: " . $email . "\n\n";
$email_message .= "Message:\n" . $message . "\n";

// Up to 3 photos, 8 MB each. The type is read from the file itself, not from its name.
$photos = [];
$uploads = isset($_FILES["photos"]) && is_array($_FILES["photos"]["error"]) ? $_FILES["photos"] : ["error" => []];
foreach ($uploads["error"] as $i => $upload_error) {
    if ($upload_error === UPLOAD_ERR_NO_FILE) continue;

    $file = $uploads["tmp_name"][$i];
    $type = null;
    if ($upload_error === UPLOAD_ERR_OK && is_uploaded_file($file) && $uploads["size"][$i] <= 8 * 1024 * 1024) {
        $info = @getimagesize($file);
        $types = ["image/jpeg" => "jpg", "image/png" => "png", "image/webp" => "webp"];
        if ($info && isset($types[$info["mime"]])) {
            $type = [$info["mime"], $types[$info["mime"]]];
        } elseif (preg_match('/^ftyp(heic|heix|hevc|mif1|msf1)/', (string) file_get_contents($file, false, null, 4, 8))) {
            $type = ["image/heic", "heic"]; // iPhone photos
        }
    }
    if ($type === null || count($photos) === 3) {
        header("Location: index.html?error=photos");
        exit;
    }
    $photos[] = ["type" => $type[0], "name" => "photo-" . (count($photos) + 1) . "." . $type[1], "data" => file_get_contents($file)];
}

// The email comes from my own address, because Yahoo, AOL and others block mail that only
// claims to be from them. Hitting reply still goes to the visitor.
$headers = "From: \"Website Contact Form\" <" . $to . ">\r\n";
$headers .= "Reply-To: " . $email . "\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "X-Mailer: PHP/" . phpversion() . "\r\n";

if ($photos) {
    $boundary = "photos-" . bin2hex(random_bytes(16));
    $headers .= "Content-Type: multipart/mixed; boundary=\"" . $boundary . "\"";
    $email_message = "--$boundary\nContent-Type: text/plain; charset=UTF-8\nContent-Transfer-Encoding: 8bit\n\n" . $email_message;
    foreach ($photos as $photo) {
        $email_message .= "\n--$boundary\nContent-Type: {$photo["type"]}; name=\"{$photo["name"]}\"\n"
            . "Content-Disposition: attachment; filename=\"{$photo["name"]}\"\nContent-Transfer-Encoding: base64\n\n"
            . chunk_split(base64_encode($photo["data"]), 76, "\n");
    }
    $email_message .= "--$boundary--\n";
} else {
    $headers .= "Content-Type: text/plain; charset=UTF-8";
}

// Names with accents or emoji have to be encoded to be safe in a subject line
if (preg_match('/[^\x20-\x7E]/', $subject)) {
    $subject = "=?UTF-8?B?" . base64_encode($subject) . "?=";
}

// Send email
$mail_sent = mail($to, $subject, $email_message, $headers);

// Redirect to thank you page
if ($mail_sent) {
    header("Location: thanks.html");
} else {
    header("Location: index.html?error=send_failed");
}
exit;
?>
