<!-- session and role-based access control functions -->
 <!-- Starts the session and provides reusable gatekeeper functions so every protected page and API checks the user's role in the same way -->
<?php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

/**
 * SECURITY (RBAC): Redirect to the login page unless the logged-in user has $role.
 * Used by APIs that receive normal HTML form submissions (redirect responses).
 *
 * @param string $role      Required role: 'user' or 'admin'.
 * @param string $loginPath Relative path from the calling page to login.html.
 */
function requireRole(string $role, string $loginPath = '../login.html'): void
{
    if (!isset($_SESSION['role']) || $_SESSION['role'] !== $role) {
        header('Location: ' . $loginPath . '?error=unauthorized');
        exit();
    }
}

/**
 * SECURITY (RBAC): Stop an API request with a JSON 401 error unless the logged-in
 * user has one of the allowed roles. Used by AJAX endpoints that return JSON.
 *
 * @param array $allowedRoles e.g. ['user'] or ['user', 'admin'].
 */
function requireRoleJson(array $allowedRoles): void
{
    if (!isset($_SESSION['user_id'], $_SESSION['role']) || !in_array($_SESSION['role'], $allowedRoles, true)) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Unauthorized. Please log in again.']);
        exit();
    }
}

/**
 * Returns the logged-in user's ID from the server-side session.
 * SECURITY (IDOR prevention): the ID never comes from client input.
 */
function currentUserId(): int
{
    return (int)($_SESSION['user_id'] ?? 0);
}
