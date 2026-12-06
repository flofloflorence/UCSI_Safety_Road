<?php
/**
 * UCSI Safety Road - Delete Own Forum Comment
 * Method  : POST  comment_id
 * Purpose : Lets a user delete a comment they wrote.
 * Security: Ownership is checked on the server using the session user ID,
 *           so a user cannot delete someone else's comment by changing the ID.
 *           Admins delete comments through admin_delete_comment.php instead.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

requirePost();

$commentId = readPositiveId(INPUT_POST, 'comment_id');
if ($commentId === null) {
    jsonResponse(400, ['success' => false, 'message' => 'Invalid comment.']);
}

// Find who wrote the comment and which report it belongs to.
$findStmt = mysqli_prepare($conn, 'SELECT user_id, report_id FROM report_comments WHERE id = ?');
mysqli_stmt_bind_param($findStmt, 'i', $commentId);
mysqli_stmt_execute($findStmt);
$found = mysqli_fetch_assoc(mysqli_stmt_get_result($findStmt));
mysqli_stmt_close($findStmt);

if (!$found) {
    jsonResponse(404, ['success' => false, 'message' => 'This comment has already been deleted.']);
}
if ((int)$found['user_id'] !== currentUserId()) {
    jsonResponse(403, ['success' => false, 'message' => 'You can only delete your own comments.']);
}

$deleteStmt = mysqli_prepare($conn, 'DELETE FROM report_comments WHERE id = ?');
mysqli_stmt_bind_param($deleteStmt, 'i', $commentId);
if (!mysqli_stmt_execute($deleteStmt)) {
    error_log('Deleting comment: ' . mysqli_stmt_error($deleteStmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not delete the comment.']);
}
mysqli_stmt_close($deleteStmt);

$reportId = (int)$found['report_id'];
$total = countForReport($conn, 'report_comments', $reportId);
mysqli_close($conn);

jsonResponse(200, [
    'success'    => true,
    'message'    => 'Comment deleted.',
    'comment_id' => $commentId,
    'report_id'  => $reportId,
    'comments'   => $total,
]);
