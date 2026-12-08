<?php

require_once __DIR__ . "/../includes/session_config.php"; // session start
require_once __DIR__ . "/../config/db_connect.php";
require_once __DIR__ . "/../includes/helpers.php";
require_once __DIR__ . "/../includes/validation.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    redirectTo("../register.html");
} 

$username = "";
$email = "";
$password = "";
$confirmPassword = "";

if (isset($_POST["username"])) {
    $username = normalizeName((string)$_POST["username"]);
}

if (isset($_POST["email"])) {
    $email = strtolower(trim((string)$_POST["email"]));
}

if (isset($_POST["password"])) {
    $password = (string)$_POST["password"];
}

if (isset($_POST["confirm_password"])) {
    $confirmPassword = (string)$_POST["confirm_password"];
}

$validationError = validateRegistration($username, $email, $password, $confirmPassword);
if ($validationError !== null) {
    redirectTo("../register.html?error=" . $validationError);
}

// check with database - email must not already be registered
$checkStmt = mysqli_prepare($conn, "SELECT id FROM users WHERE email = ? LIMIT 1");
mysqli_stmt_bind_param($checkStmt, "s", $email);
mysqli_stmt_execute($checkStmt);
mysqli_stmt_store_result($checkStmt);
$emailExists = mysqli_stmt_num_rows($checkStmt) > 0;
mysqli_stmt_close($checkStmt);

if ($emailExists) {
    redirectTo("../register.html?error=exists");
}

// Security purpose: Store only the bcrypt hash, never the plain password
$passwordHash = password_hash($password, PASSWORD_DEFAULT);
$role         = "user";

$insertStmt = mysqli_prepare($conn, "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)");
mysqli_stmt_bind_param($insertStmt, "ssss", $username, $email, $passwordHash, $role);
$created = mysqli_stmt_execute($insertStmt);

if (!$created) {
    error_log("Registration insert failed: " . mysqli_stmt_error($insertStmt));
}
mysqli_stmt_close($insertStmt);
mysqli_close($conn);

if ($created) {
    redirectTo("../login.html?status=registered");
} else {
    redirectTo("../register.html?error=server");
}