<?php
/**
 * UCSI Safety Road - Database Connection
 * Purpose : Opens one shared MySQLi connection ($conn) and sets PHP and MySQL
 *           to Malaysia time (UTC+8).
 * Usage   : Other pages load it with require_once 'db_connect.php';
 * Note    : Connection settings come from db_config.php.
 */

require_once __DIR__ . '/db_config.php';

// Turn off automatic exceptions (PHP 8.1+) so errors can be checked manually
mysqli_report(MYSQLI_REPORT_OFF);

// Connect using the settings from db_config.php
$conn = mysqli_connect(DB_HOST, DB_USER, DB_PASS, DB_NAME, DB_PORT);

// Stop the page if the connection fails; log the real error, show a safe message
if (!$conn) {
    error_log('Database connection failed: ' . mysqli_connect_error());
    die('Database connection failed. Please check MySQL in XAMPP and db_config.php.');
}

// Use utf8mb4 so all characters are stored correctly
mysqli_set_charset($conn, 'utf8mb4');

// Keep PHP and MySQL on the same timezone so timestamps match
date_default_timezone_set('Asia/Kuala_Lumpur');
mysqli_query($conn, "SET time_zone = '+08:00'");