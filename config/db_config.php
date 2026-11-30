<?php
/**
 * UCSI Safety Road - Database Settings
 * Purpose : Single place for the MySQL connection details used by
 *           db_connect.php.
 * Note    : XAMPP default is user "root" with an empty password on port 3306.
 *           Change these values only on your own laptop if your MySQL differs.
 */

define('DB_HOST', 'localhost');          // MySQL server address
define('DB_USER', 'root');               // Default XAMPP username
define('DB_PASS', '');                   // Default XAMPP password is empty
define('DB_NAME', 'ucsi_safety_road');   // Database created by ucsi_safety_road.sql
define('DB_PORT', 3306);                 // Default MySQL port