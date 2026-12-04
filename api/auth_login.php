<!-- authentication api (receive POST from login page - get email and password) -->
<!-- verify the credentials against the database, start a role-based session and redirect to the correct portal. -->

<?php

session_start();
require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/helpers.php';
require_once __DIR__ . '/../includes/validation.php';

// SECURITY: Restrict direct browser GET access
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    redirectTo('../login.html');
}

// VALIDATION (server-side): required fields + email/password format (regex)
$email    = strtolower(trim((string)($_POST['email'] ?? '')));  // case-insensitive emails
$password = (string)($_POST['password'] ?? '');

$validationError = validateLogin($email, $password);
if ($validationError !== null) {
    redirectTo('../login.html?error=' . $validationError);
}

// SECURITY: Prepared Statement prevents SQL Injection
$stmt = mysqli_prepare($conn, "SELECT id, email, password_hash, username, role FROM users WHERE email = ? LIMIT 1");

if (!$stmt) {
    error_log('Auth Login Error - SQL Prepare Failed: ' . mysqli_error($conn));
    redirectTo('../login.html?error=server');
}

mysqli_stmt_bind_param($stmt, "s", $email);
mysqli_stmt_execute($stmt);
$user = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
mysqli_stmt_close($stmt);
mysqli_close($conn);

// SECURITY: Verify the bcrypt hash
if ($user && password_verify($password, $user['password_hash'])) {

    // SECURITY: New session ID prevents Session Fixation attacks
    session_regenerate_id(true);

    $_SESSION['user_id']  = (int)$user['id'];
    $_SESSION['username'] = $user['username'];
    $_SESSION['email']    = $user['email'];
    $_SESSION['role']     = strtolower(trim($user['role']));

    // Role-based redirect
    redirectTo($_SESSION['role'] === 'admin' ? '../admin/dashboard.html' : '../views/user_dashboard.html');
}

// Wrong password OR no account with this email -> same generic code
// SECURITY: one message for both cases prevents account enumeration
redirectTo('../login.html?error=invalid_credentials');
