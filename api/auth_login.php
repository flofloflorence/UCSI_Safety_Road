<?php
// verify the credentials against the database, start a role-based session and redirect to the correct portal
// when the user ticks the rmb email box and logs in, this file saves their email in a cookie

// include required config files (session and database) and helper functions
require_once __DIR__ . "/../includes/session_config.php"; // start session
require_once __DIR__ . "/../config/db_connect.php";
require_once __DIR__ . "/../includes/helpers.php";
require_once __DIR__ . "/../includes/validation.php";

// restrict direct browser GET access (only accept POST requests)
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    redirectTo("../login.html");
}

// validation
$email = "";
$password = "";

if (isset($_POST["email"])) {
    $email = strtolower(trim((string)$_POST["email"]));
}

if (isset($_POST["password"])) {
    $password = (string)$_POST["password"];
}

$validationError = validateLogin($email, $password);
if ($validationError !== null) {
    redirectTo("../login.html?error=" . $validationError);
}

// prepared statement prevents SQL Injection
$stmt = mysqli_prepare($conn, "SELECT id, email, password_hash, username, role FROM users WHERE email = ? LIMIT 1");

if (!$stmt) {
    error_log("Auth Login Error - SQL Prepare Failed: " . mysqli_error($conn));
    redirectTo("../login.html?error=server");
}

mysqli_stmt_bind_param($stmt, "s", $email);
mysqli_stmt_execute($stmt);
$user = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
mysqli_stmt_close($stmt);
mysqli_close($conn);

// verify the bcrypt hash
if ($user && password_verify($password, $user["password_hash"])) {

    // new session ID prevents Session Fixation attacks
    session_regenerate_id(true);

    // start the 30-min idle timer and clear any old expired note
    unset($_SESSION["session_expired"]);
    $_SESSION["last_activity"] = time();

    $_SESSION["user_id"]  = (int)$user["id"];
    $_SESSION["username"] = $user["username"];
    $_SESSION["email"]    = $user["email"];
    $_SESSION["role"]     = strtolower(trim($user["role"]));

    // remember my email cookie checkbox
    if (isset($_POST["remember"])) {
        // ticked: keep the email for 30 days (86400 seconds = 1 day)
        // httponly = true: JavaScript cannot read it; only PHP reads it via $_COOKIE
        setcookie(REMEMBER_EMAIL_COOKIE, $user["email"], time() + (86400 * REMEMBER_EMAIL_DAYS), "/", "", false, true);
    } elseif (isset($_COOKIE[REMEMBER_EMAIL_COOKIE])) {
        // not ticked: delete an old cookie by giving it an expiry date in the past
        setcookie(REMEMBER_EMAIL_COOKIE, "", time() - 3600, "/", "", false, true);
    }

    if ($_SESSION["role"] === "admin") {
        redirectTo("../admin/dashboard.html");
    } else {
        redirectTo("../user/dashboard.html");
    }
}

if (!$user) {
    redirectTo('../login.html?error=email_not_registered');
}

// email exists but the password is wrong
redirectTo('../login.html?error=invalid_credentials');