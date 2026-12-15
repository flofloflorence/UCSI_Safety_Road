<?php

// Admin API to delete forum comments
require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['admin']);

require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../includes/forum_helpers.php';

requirePost();

// Validate comment ID
$commentId = readPositiveId(INPUT_POST, 'comment_id');

if ($commentId === null) {
    jsonResponse(400, [
        'success' => false,
        'message' => 'Invalid comment.'
    ]);
}

// Delete selected comment
$stmt = mysqli_prepare($conn, 'DELETE FROM report_comments WHERE id = ?');
mysqli_stmt_bind_param($stmt, 'i', $commentId);

if (!mysqli_stmt_execute($stmt)) {
    error_log('Admin deleting comment: ' . mysqli_stmt_error($stmt));

    jsonResponse(500, [
        'success' => false,
        'message' => 'Could not delete the comment.'
    ]);
}

// Check if the comment was deleted
$deleted = mysqli_stmt_affected_rows($stmt) === 1;

mysqli_stmt_close($stmt);
mysqli_close($conn);

if (!$deleted) {
    jsonResponse(404, [
        'success' => false,
        'message' => 'This comment has already been deleted.'
    ]);
}

// Return success response
jsonResponse(200, [
    'success' => true,
    'message' => 'Comment deleted.',
    'comment_id' => $commentId
]);
