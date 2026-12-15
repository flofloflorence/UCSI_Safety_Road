<?php

function e($value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES, 'UTF-8');
}
//  Send a JSON response with an HTTP status code and stop the script.

function jsonResponse(int $statusCode, array $data): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit();
}

// Redirect the browser to another page (relative to the calling API file) and stop
// Used by APIs that receive normal HTML form submissions
function redirectTo(string $location): void
{
    header('Location: ' . $location);
    exit();
}

// remember my email cookie on login page
// used by auth_login.php to set/delete, remember_email.php read the cookie
const REMEMBER_EMAIL_COOKIE = 'remember_email';
const REMEMBER_EMAIL_DAYS   = 30;