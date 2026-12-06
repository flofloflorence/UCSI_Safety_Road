<?php
/**
 * UCSI Safety Road - Community Forum Posts
 * Method  : GET  ?sort=newest (default) | top
 * Returns : Every active report (pending approval, assigned, in progress) with its
 *           upvote count, comment count and whether the current user upvoted it.
 * Privacy : The reporter's name, email and user ID are never sent. Posts only say
 *           "is_mine" so the owner can see which posts are theirs.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

// Only two sort options are allowed, so user input never goes into the SQL.
$sort = filter_input(INPUT_GET, 'sort') === 'top' ? 'top' : 'newest';
$orderBy = $sort === 'top'
    ? 'upvote_count DESC, r.created_at DESC, r.id DESC'  // most upvoted first, ties -> newest
    : 'r.created_at DESC, r.id DESC';                     // newest first

$userId = currentUserId();

// Upvote and comment totals are counted once per report with GROUP BY,
// then joined to each report.
$stmt = mysqli_prepare($conn, "
    SELECT r.id, r.user_id, r.description, r.lat, r.lng, r.photo_path, r.status,
           r.admin_remarks, r.created_at, r.updated_at,
           c.name                    AS category_name,
           COALESCE(uv.total, 0)     AS upvote_count,
           COALESCE(cm.total, 0)     AS comment_count,
           (mine.user_id IS NOT NULL) AS has_upvoted
    FROM reports r
    LEFT JOIN categories c ON c.id = r.category_id
    LEFT JOIN (SELECT report_id, COUNT(*) AS total FROM report_upvotes  GROUP BY report_id) uv
           ON uv.report_id = r.id
    LEFT JOIN (SELECT report_id, COUNT(*) AS total FROM report_comments GROUP BY report_id) cm
           ON cm.report_id = r.id
    LEFT JOIN report_upvotes mine
           ON mine.report_id = r.id AND mine.user_id = ?
    WHERE r.status IN (" . forumStatusSql($conn) . ")
    ORDER BY {$orderBy}
");
if (!$stmt) {
    error_log('Preparing forum posts: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load the forum.']);
}
mysqli_stmt_bind_param($stmt, 'i', $userId);
if (!mysqli_stmt_execute($stmt)) {
    error_log('Loading forum posts: ' . mysqli_stmt_error($stmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load the forum.']);
}
$result = mysqli_stmt_get_result($stmt);

$posts = [];
while ($row = mysqli_fetch_assoc($result)) {
    $posts[] = [
        'id'            => (int)$row['id'],
        'category'      => $row['category_name'] ?? 'Unknown',
        'description'   => $row['description'] ?? '',
        'lat'           => $row['lat'],
        'lng'           => $row['lng'],
        'photos'        => splitPhotoPaths($row['photo_path']),
        'status'        => $row['status'],
        'admin_remarks' => $row['admin_remarks'] ?? '',
        'created_at'    => $row['created_at'],
        'updated_at'    => $row['updated_at'],
        'upvotes'       => (int)$row['upvote_count'],
        'comments'      => (int)$row['comment_count'],
        'has_upvoted'   => (bool)$row['has_upvoted'],
        'is_mine'       => (int)$row['user_id'] === $userId,
    ];
}
mysqli_stmt_close($stmt);
mysqli_close($conn);

jsonResponse(200, ['success' => true, 'sort' => $sort, 'posts' => $posts]);
