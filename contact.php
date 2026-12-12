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
$name = isset($_POST["name"]) ? trim($_POST["name"]) : "";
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
$subject = "Contact Form Submission from " . $name;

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

// Email headers
$headers = "From: " . $email . "\r\n";
$headers .= "Reply-To: " . $email . "\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= "X-Mailer: PHP/" . phpversion();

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
