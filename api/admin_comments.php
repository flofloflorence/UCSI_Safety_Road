<?php
// admin: list forum comments with the real author
// optional filters: report_id and search

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['admin']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

// filters from the moderation page
$reportId = readPositiveId(INPUT_GET, 'report_id');
$searchInput = filter_input(INPUT_GET, 'search', FILTER_UNSAFE_RAW);
$search = is_string($searchInput) ? trim($searchInput) : '';

$where = [];
$types = '';
$params = [];

if ($reportId !== null) {
    $where[] = 'rc.report_id = ?';
    $types .= 'i';
    $params[] = $reportId;
}
if ($search !== '') {
    // escape % and _ for the LIKE search
    $where[] = 'rc.comment LIKE ?';
    $types .= 's';
    $params[] = '%' . addcslashes($search, '%_\\') . '%';
}
$whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

$stmt = mysqli_prepare($conn, "
    SELECT rc.id, rc.report_id, rc.comment, rc.created_at,
           u.username, u.email,
           r.status, c.name AS category_name,
           (rc.user_id = r.user_id) AS is_reporter
    FROM report_comments rc
    JOIN users u   ON u.id = rc.user_id
    JOIN reports r ON r.id = rc.report_id
    LEFT JOIN categories c ON c.id = r.category_id
    {$whereSql}
    ORDER BY rc.created_at DESC, rc.id DESC
    LIMIT 200
");
if (!$stmt) {
    error_log('Preparing moderation list: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load forum comments.']);
}
if ($params) {
    mysqli_stmt_bind_param($stmt, $types, ...$params);
}
if (!mysqli_stmt_execute($stmt)) {
    error_log('Loading moderation list: ' . mysqli_stmt_error($stmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load forum comments.']);
}
$result = mysqli_stmt_get_result($stmt);

$comments = [];
while ($row = mysqli_fetch_assoc($result)) {
    $comments[] = [
        'id'          => (int)$row['id'],
        'report_id'   => (int)$row['report_id'],
        'category'    => $row['category_name'] ?? 'Unknown',
        'status'      => $row['status'],
        'on_forum'    => in_array($row['status'], FORUM_STATUSES, true),
        'comment'     => $row['comment'],
        'created_at'  => $row['created_at'],
        'username'    => $row['username'],
        'email'       => $row['email'],
        'is_reporter' => (bool)$row['is_reporter'],
    ];
}
mysqli_stmt_close($stmt);
mysqli_close($conn);

jsonResponse(200, ['success' => true, 'count' => count($comments), 'comments' => $comments]);
