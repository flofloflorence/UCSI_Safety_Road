<?php

// clear session data, expire session cookies

require_once __DIR__ . "/../includes/session_config.php"; // session start

// Security purpose: clear all session variables
$_SESSION = [];

// Security purpose: expire the session cookie
if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        "",
        time() - 42000,
        $params["path"],
        $params["domain"],
        $params["secure"],
        $params["httponly"]
    );
}

// security purpose: destroy the session record on the server
session_destroy();

header("Location: ../login.html?status=loggedout");
exit();
