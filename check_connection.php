<?php
// a separate PHP file to check the database connection
// db_connect.php opens the connection and stops with an error message if it fails
require_once __DIR__ . '/config/db_connect.php';

// if reach this line, the connection succeeded
echo "Connected successfully to the database: " . DB_NAME;

// run: http://localhost/UCSI_Road_Safety/check_connection.php