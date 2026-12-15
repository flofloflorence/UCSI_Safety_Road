<?php
// retrieve issue categories from db to the report submission form

// authentication and helper functions
require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

// restrict access by user and admin role
requireRoleJson(['user', 'admin']);

// after check the role, only establish db connection
require_once __DIR__ . '/../config/db_connect.php';

// retrieve all categories from db
$result = mysqli_query($conn, "SELECT id, name FROM categories ORDER BY id ASC");

// query error
if (!$result) {
    error_log('Categories query error: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Unable to load categories.']);
}

// store categories in array
$categories = [];
while ($row = mysqli_fetch_assoc($result)) {
    $categories[] = ['id' => (int)$row['id'], 'name' => $row['name']];
}

mysqli_close($conn);

// return categories in JSON format
jsonResponse(200, ['success' => true, 'categories' => $categories]);
