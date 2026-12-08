<?php
// check roles and only give them what they are authorised to see

require_once __DIR__ . "/session_config.php"; // session start

// check the user login status and role
function requireRole(string $role, string $loginPath = "../login.html"): void
{
    if (!isset($_SESSION["role"]) || $_SESSION["role"] !== $role) {
        header("Location: " . $loginPath . "?error=unauthorized");
        exit();
    }
}

function requireRoleJson(array $allowedRoles): void
{
    // return a json error if access denied
    if (!isset($_SESSION["user_id"], $_SESSION["role"]) || !in_array($_SESSION["role"], $allowedRoles, true)) {
        http_response_code(401);
        header("Content-Type: application/json");
        echo json_encode(["success" => false, "message" => "Unauthorized. Please log in again."]);
        exit();
    }
}

// get the current logged-in user ID from the session
function currentUserId(): int
{
    return (int)($_SESSION["user_id"] ?? 0);
}
