<?php
// read the "remember_email" cookies set by auth_login.php and return as JSON to prefilled in login page
// return : {"email": "john@ucsiuniversity.edu.my"} or {"email": ""} when no cookie

require_once __DIR__ . '/../includes/helpers.php';
require_once __DIR__ . '/../includes/validation.php';

$email = '';

// read the value with $_COOKIE
if (isset($_COOKIE[REMEMBER_EMAIL_COOKIE])) {
    $cookieValue = strtolower(trim((string)$_COOKIE[REMEMBER_EMAIL_COOKIE]));

    // cookies can be edited by the user, so only return a valid UCSI email
    if (preg_match(REGEX_EMAIL, $cookieValue)) {
        $email = $cookieValue;
    }
}

jsonResponse(200, ['email' => $email]);