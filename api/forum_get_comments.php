<?php
/**
 * UCSI Safety Road - Forum Comments
 * Method  : GET  ?report_id=
 * Returns : All comments on one forum post, oldest first.
 * Privacy : Every author is shown as "Anonymous", or "You" for the current user.
 *           "is_reporter" marks comments written by the person who submitted the
 *           report (useful for updates) without saying who they are.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

$reportId = readPositiveId(INPUT_GET, 'report_id');
if ($reportId === null) {
    jsonResponse(400, ['success' => false, 'message' => 'Invalid report.']);
}

$ownerId = findForumReportOwner($conn, $reportId);
if ($ownerId === null) {
    jsonResponse(404, ['success' => false, 'message' => 'This report is no longer on the forum.']);
}

$stmt = mysqli_prepare($conn, '
    SELECT id, user_id, comment, created_at
    FROM report_comments
    WHERE report_id = ?
    ORDER BY created_at ASC, id ASC
');
mysqli_stmt_bind_param($stmt, 'i', $reportId);
if (!mysqli_stmt_execute($stmt)) {
    error_log('Loading comments: ' . mysqli_stmt_error($stmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not load the comments.']);
}
$result = mysqli_stmt_get_result($stmt);

$userId = currentUserId();
$comments = [];
while ($row = mysqli_fetch_assoc($result)) {
    $authorId = (int)$row['user_id'];
    $comments[] = [
        'id'          => (int)$row['id'],
        'author'      => $authorId === $userId ? 'You' : 'Anonymous',
        'comment'     => $row['comment'],
        'created_at'  => $row['created_at'],
        'is_mine'     => $authorId === $userId,
        'is_reporter' => $authorId === $ownerId,
    ];
}
mysqli_stmt_close($stmt);
mysqli_close($conn);

jsonResponse(200, ['success' => true, 'report_id' => $reportId, 'comments' => $comments]);
