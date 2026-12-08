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
