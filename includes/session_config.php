<?php
// Start the PHP session safely - every file that needs $_SESSION loads this file

// Secure session cookie (PHPSESSID):
//  - httponly: JavaScript cannot read the cookie, so injected code cannot steal it
//  - samesite Lax: other websites cannot send requests using the user's login
//  - lifetime 0: the cookie is removed when the browser is closed

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

// idle timeout (log the user out after 30 mins without any request) demo: 1 * 60
const SESSION_IDLE_LIMIT = 30 * 60;   // 30 minutes x 60 seconds

if (isset($_SESSION["user_id"], $_SESSION["last_activity"]) && time() - $_SESSION["last_activity"] > SESSION_IDLE_LIMIT) {
    $_SESSION = [];                        // remove the login data
    session_regenerate_id(true);           // the old session ID stops working
    $_SESSION["session_expired"] = true;   // tells the login page to show the expiry message
}

// Still logged in: save the time of this request (every click resets the 30 minutes)
if (isset($_SESSION["user_id"])) {
    $_SESSION["last_activity"] = time();
}