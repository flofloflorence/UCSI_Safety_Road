<?php
/**
 * UCSI Safety Road - Post a Forum Comment
 * Method  : POST  report_id, comment
 * Purpose : Saves an anonymous comment on a forum post.
 * Rules   : Comment cannot be empty and must be 500 characters or fewer.
 *           The report must still be on the forum.
 * Security: The comment is saved as plain text. forum.js must show it with
 *           textContent (not innerHTML) so HTML in a comment never runs.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

requirePost();

$reportId = readPositiveId(INPUT_POST, 'report_id');
$commentInput = filter_input(INPUT_POST, 'comment', FILTER_UNSAFE_RAW);
$comment = is_string($commentInput) ? trim($commentInput) : '';

if ($reportId === null) {
    jsonResponse(400, ['success' => false, 'message' => 'Invalid report.']);
}
if ($comment === '') {
    jsonResponse(400, ['success' => false, 'message' => 'Write a comment before posting.']);
}
if (mb_strlen($comment) > FORUM_COMMENT_LIMIT) {
    jsonResponse(400, ['success' => false, 'message' => 'Comments can be up to ' . FORUM_COMMENT_LIMIT . ' characters.']);
}

$ownerId = findForumReportOwner($conn, $reportId);
if ($ownerId === null) {
    jsonResponse(404, ['success' => false, 'message' => 'This report is no longer on the forum.']);
}

$userId = currentUserId();
$stmt = mysqli_prepare($conn, 'INSERT INTO report_comments (report_id, user_id, comment) VALUES (?, ?, ?)');
mysqli_stmt_bind_param($stmt, 'iis', $reportId, $userId, $comment);
if (!mysqli_stmt_execute($stmt)) {
    error_log('Saving comment: ' . mysqli_stmt_error($stmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not post your comment.']);
}
$commentId = mysqli_insert_id($conn);
mysqli_stmt_close($stmt);

$total = countForReport($conn, 'report_comments', $reportId);
mysqli_close($conn);

// Send back the new comment so forum.js can add it to the list straight away.
jsonResponse(201, [
    'success'  => true,
    'message'  => 'Comment posted.',
    'comments' => $total,
    'comment'  => [
        'id'          => $commentId,
        'author'      => 'You',
        'comment'     => $comment,
        'created_at'  => date('Y-m-d H:i:s'),
        'is_mine'     => true,
        'is_reporter' => $userId === $ownerId,
    ],
]);
