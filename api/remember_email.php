<?php

// read the "remember_email" cookies set by auth_login.php and return it as JSON, so login.html (a static HTML page) can pre-fill the email field
// Returns : {"email": "john@ucsiuniversity.edu.my"} or {"email": ""} when no cookie

require_once __DIR__ . '/../includes/helpers.php';
require_once __DIR__ . '/../includes/validation.php';

$email = '';

// COOKIE: read the value with $_COOKIE; isset() checks that the cookie exists
if (isset($_COOKIE[REMEMBER_EMAIL_COOKIE])) {
    $cookieValue = strtolower(trim((string)$_COOKIE[REMEMBER_EMAIL_COOKIE]));

    // SECURITY: cookies can be edited by the user, so only return a valid UCSI email
    if (preg_match(REGEX_EMAIL, $cookieValue)) {
        $email = $cookieValue;
    }
}

jsonResponse(200, ['email' => $email]);

// Next time the user opens login.html, the new api/remember_email.php reads $_COOKIE['remember_email']. The email is filled in and the box is ticked, so the user only types their password.
// If the user logs in with the box unticked, the cookie is deleted by giving it an expiry date in the past (time() - 3600)