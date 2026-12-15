<?php
// decide where the user goes based on their previous unsaved session data

// call session_start() to read the visitor's session cookie and load the session data from the server ($_SESSION)
require_once __DIR__ . "/../includes/auth_guard.php";
require_once __DIR__ . "/../includes/helpers.php";

// "expired" is true once after a 30-minute idle timeout (see includes/session_config.php)
if (!isset($_SESSION["user_id"], $_SESSION["role"])) {
    $expired = !empty($_SESSION["session_expired"]);
    unset($_SESSION["session_expired"]);   // show the message only once
    jsonResponse(200, ["loggedIn" => false, "expired" => $expired]);
}

// session in json format
jsonResponse(200, [
    "loggedIn" => true,
    "role"     => $_SESSION["role"],
    "username" => $_SESSION["username"] ?? "",
]);