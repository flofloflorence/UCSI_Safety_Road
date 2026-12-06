<?php

/**
 * Admin Dashboard API
 * Retrieves all road safety reports and status counts.
 * Only authenticated administrators can access this API.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

// Restrict access to administrators
requireRoleJson(['admin']);

// Connect to the existing database
require_once __DIR__ . '/../config/db_connect.php';

// Initialize report status counts
$counts = [
    'pending' => 0,
    'assigned' => 0,
    'progress' => 0,
    'resolved' => 0,
    'invalid' => 0
];

// Match database status to dashboard counters
$statusMap = [
    'pending approval' => 'pending',
    'assigned' => 'assigned',
    'in progress' => 'progress',
    'resolved' => 'resolved',
    'invalid' => 'invalid'
];

// Retrieve reports with reporter and category details
$sql = "
    SELECT
        r.id,
        r.description,
        r.lat,
        r.lng,
        r.photo_path,
        r.status,
        r.admin_remarks,
        r.created_at,
        r.updated_at,
        u.username,
        c.name AS category_name,
        rs.after_photo_path,
        rs.remarks AS resolution_remarks,
        rs.resolved_at
    FROM reports r
    JOIN users u
        ON r.user_id = u.id
    JOIN categories c
        ON r.category_id = c.id
    LEFT JOIN resolutions rs
        ON r.id = rs.report_id
    ORDER BY r.created_at DESC, r.id DESC
";

$result = mysqli_query($conn, $sql);

// Handle database errors
if (!$result) {
    error_log(mysqli_error($conn));

    jsonResponse(500, [
        'success' => false,
        'message' => 'Unable to load reports.'
    ]);
}

$reports = [];

// Retrieve each report and calculate status counts
while ($row = mysqli_fetch_assoc($result)) {

    $status = $row['status'];

    if (isset($statusMap[$status])) {
        $counts[$statusMap[$status]]++;
    }

    $reports[] = [
        'id' => (int)$row['id'],
        'username' => $row['username'],
        'category' => $row['category_name'],
        'description' => $row['description'],
        'latitude' => $row['lat'],
        'longitude' => $row['lng'],
        'photo_path' => $row['photo_path'],
        'status' => $status,
        'admin_remarks' => $row['admin_remarks'],
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at'],
        'after_photo_path' => $row['after_photo_path'],
        'resolution_remarks' => $row['resolution_remarks'],
        'resolved_at' => $row['resolved_at']
    ];
}

mysqli_close($conn);

// Return dashboard data in JSON format
jsonResponse(200, [
    'success' => true,
    'username' => $_SESSION['username'] ?? 'Admin',
    'counts' => $counts,
    'reports' => $reports
]);
