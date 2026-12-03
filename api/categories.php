<?php
/**
 * Returns Kar Shin's issue categories for the report submission form.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user', 'admin']);

require_once __DIR__ . '/../config/db_connect.php';

$result = mysqli_query($conn, "SELECT id, name FROM categories ORDER BY id ASC");

if (!$result) {
    error_log('Categories query error: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Unable to load categories.']);
}

$categories = [];
while ($row = mysqli_fetch_assoc($result)) {
    $categories[] = ['id' => (int)$row['id'], 'name' => $row['name']];
}
mysqli_close($conn);

jsonResponse(200, ['success' => true, 'categories' => $categories]);
