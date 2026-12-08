<?php
/**
 * Returns a campus-wide active report count and the signed-in user's reports.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

$activeResult = mysqli_query($conn, "
    SELECT COUNT(*) AS active_count
    FROM reports
    WHERE status IN ('pending approval', 'assigned', 'in progress')
");
if (!$activeResult) {
    error_log('Campus report count: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load the campus report count.']);
}
$campusActiveReports = (int)mysqli_fetch_assoc($activeResult)['active_count'];

// The status totals and visible rows come from the same query.
$statusCounts = ['pending' => 0, 'assigned' => 0, 'progress' => 0, 'resolved' => 0, 'invalid' => 0];
$statusKeyMap = [
    'pending approval' => 'pending',
    'assigned'         => 'assigned',
    'in progress'      => 'progress',
    'resolved'         => 'resolved',
    'invalid'          => 'invalid',
];

$userId = currentUserId();
$reportsStmt = mysqli_prepare($conn, "
    SELECT r.id, r.description, r.lat, r.lng, r.photo_path, r.status,
           r.admin_remarks, r.created_at, r.updated_at,
           c.name AS category_name,
           res.after_photo_path
    FROM reports r
    LEFT JOIN categories c ON r.category_id = c.id
    LEFT JOIN resolutions res ON res.report_id = r.id   -- 1:1, repair proof uploaded by the admin
    WHERE r.user_id = ?
    ORDER BY r.created_at DESC, r.id DESC
");
if (!$reportsStmt) {
    error_log('Preparing report history: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load your reports.']);
}
mysqli_stmt_bind_param($reportsStmt, "i", $userId);
if (!mysqli_stmt_execute($reportsStmt)) {
    error_log('Loading report history: ' . mysqli_stmt_error($reportsStmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load your reports.']);
}
$reportsResult = mysqli_stmt_get_result($reportsStmt);

$reports = [];
while ($row = mysqli_fetch_assoc($reportsResult)) {
    $statusKey = $statusKeyMap[$row['status']] ?? null;
    if ($statusKey !== null) {
        $statusCounts[$statusKey]++;
    }
    $reports[] = [
        'id'            => (int)$row['id'],
        'category'      => $row['category_name'] ?? 'Unknown',
        'description'   => $row['description'] ?? '',
        'lat'           => $row['lat'],
        'lng'           => $row['lng'],
        'photos'        => splitPhotoPaths($row['photo_path']),
        'repair_photo'  => $row['after_photo_path'] ?: null,   // only set once the report is resolved
        'status'        => $row['status'],
        'admin_remarks' => $row['admin_remarks'] ?? '',
        'created_at'    => $row['created_at'],
        'updated_at'    => $row['updated_at'],
    ];
}
mysqli_stmt_close($reportsStmt);
mysqli_close($conn);

jsonResponse(200, [
    'success'  => true,
    'username' => $_SESSION['username'] ?? 'User',
    'campus'   => ['active_reports' => $campusActiveReports],
    'counts'   => $statusCounts,
    'reports'  => $reports,
]);