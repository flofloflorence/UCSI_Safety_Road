<!-- registration api (POST from register.html - get name, email, password))-->
<?php

session_start();
require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/helpers.php';
require_once __DIR__ . '/../includes/validation.php';

// SECURITY: Only accept form submissions (POST)
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    redirectTo('../register.html');
} 

$username        = normalizeName((string)($_POST['username'] ?? ''));  // extra spaces removed
$email           = strtolower(trim((string)($_POST['email'] ?? '')));  // case-insensitive emails
$password        = (string)($_POST['password'] ?? '');
$confirmPassword = (string)($_POST['confirm_password'] ?? '');

// VALIDATION (server-side): required fields + regex checks, never trust the browser alone
$validationError = validateRegistration($username, $email, $password, $confirmPassword);
if ($validationError !== null) {
    redirectTo('../register.html?error=' . $validationError);
}

// DATABASE CHECK: Email must not already be registered (Prepared Statement)
$checkStmt = mysqli_prepare($conn, "SELECT id FROM users WHERE email = ? LIMIT 1");
mysqli_stmt_bind_param($checkStmt, "s", $email);
mysqli_stmt_execute($checkStmt);
mysqli_stmt_store_result($checkStmt);
$emailExists = mysqli_stmt_num_rows($checkStmt) > 0;
mysqli_stmt_close($checkStmt);

if ($emailExists) {
    redirectTo('../register.html?error=exists');
}

// SECURITY: Store only the bcrypt hash, never the plain password
$passwordHash = password_hash($password, PASSWORD_DEFAULT);
$role         = 'user';

$insertStmt = mysqli_prepare($conn, "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)");
mysqli_stmt_bind_param($insertStmt, "ssss", $username, $email, $passwordHash, $role);
$created = mysqli_stmt_execute($insertStmt);

if (!$created) {
    error_log('Registration insert failed: ' . mysqli_stmt_error($insertStmt));
}
mysqli_stmt_close($insertStmt);
mysqli_close($conn);

redirectTo($created ? '../login.html?status=registered' : '../register.html?error=server');
