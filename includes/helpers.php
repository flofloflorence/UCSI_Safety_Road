<!-- shared functions -->

<?php

/**
 * SECURITY (XSS): Escape a value for safe HTML output.
 */
function e($value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES, 'UTF-8');
}

/**
 * Send a JSON response with an HTTP status code and stop the script.
 */
function jsonResponse(int $statusCode, array $data): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit();
}

/**
 * Redirect the browser to another page (relative to the calling API file) and stop.
 * Used by APIs that receive normal HTML form submissions.
 */
function redirectTo(string $location): void
{
    header('Location: ' . $location);
    exit();
}

