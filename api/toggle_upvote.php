<?php
/**
 * UCSI Safety Road - Upvote / Remove Upvote
 * Method  : POST  report_id
 * Purpose : First click adds the user's upvote, the next click removes it.
 * Rules   : One upvote per user per report (composite primary key in report_upvotes).
 *           Users cannot upvote their own report.
 *           Only reports still on the forum can be upvoted.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

requirePost();

$reportId = readPositiveId(INPUT_POST, 'report_id');
if ($reportId === null) {
    jsonResponse(400, ['success' => false, 'message' => 'Invalid report.']);
}

$ownerId = findForumReportOwner($conn, $reportId);
if ($ownerId === null) {
    jsonResponse(404, ['success' => false, 'message' => 'This report is no longer on the forum.']);
}

$userId = currentUserId();
if ($ownerId === $userId) {
    jsonResponse(403, ['success' => false, 'message' => 'You cannot upvote your own report.']);
}

// Try to add the upvote. INSERT IGNORE adds nothing if this user already upvoted,
// because (report_id, user_id) is the primary key.
$insertStmt = mysqli_prepare($conn, 'INSERT IGNORE INTO report_upvotes (report_id, user_id) VALUES (?, ?)');
mysqli_stmt_bind_param($insertStmt, 'ii', $reportId, $userId);
if (!mysqli_stmt_execute($insertStmt)) {
    error_log('Adding upvote: ' . mysqli_stmt_error($insertStmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not update your upvote.']);
}
$upvoted = mysqli_stmt_affected_rows($insertStmt) === 1;
mysqli_stmt_close($insertStmt);

// Nothing was added, so the user had already upvoted: remove it instead.
if (!$upvoted) {
    $deleteStmt = mysqli_prepare($conn, 'DELETE FROM report_upvotes WHERE report_id = ? AND user_id = ?');
    mysqli_stmt_bind_param($deleteStmt, 'ii', $reportId, $userId);
    if (!mysqli_stmt_execute($deleteStmt)) {
        error_log('Removing upvote: ' . mysqli_stmt_error($deleteStmt));
        jsonResponse(500, ['success' => false, 'message' => 'Could not update your upvote.']);
    }
    mysqli_stmt_close($deleteStmt);
}

$total = countForReport($conn, 'report_upvotes', $reportId);
mysqli_close($conn);

jsonResponse(200, [
    'success'   => true,
    'report_id' => $reportId,
    'upvoted'   => $upvoted,
    'upvotes'   => $total,
]);
