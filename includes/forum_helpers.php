<?php
/**
 * UCSI Safety Road - Community Forum Helpers
 * Purpose : Shared rules for the forum APIs (posts, upvotes, comments, moderation).
 * Needs   : includes/helpers.php (jsonResponse) and config/db_connect.php ($conn)
 *           to be loaded first.
 */

// Reports with these statuses are shown on the forum.
// Resolved and invalid reports are hidden from the forum but never deleted.
const FORUM_STATUSES = ['pending approval', 'assigned', 'in progress'];

// Longest comment allowed (the textarea in user/dashboard.html also uses 500).
const FORUM_COMMENT_LIMIT = 500;

/**
 * Builds the SQL list for FORUM_STATUSES, e.g. 'pending approval','assigned'.
 * SECURITY: built only from the constant above, never from user input.
 */
function forumStatusSql(mysqli $conn): string
{
    $quoted = array_map(
        fn($status) => "'" . mysqli_real_escape_string($conn, $status) . "'",
        FORUM_STATUSES
    );
    return implode(',', $quoted);
}

/**
 * Returns the owner's user ID of a report that is currently on the forum,
 * or null if the report does not exist or is resolved/invalid.
 */
function findForumReportOwner(mysqli $conn, int $reportId): ?int
{
    $stmt = mysqli_prepare($conn, "
        SELECT user_id FROM reports
        WHERE id = ? AND status IN (" . forumStatusSql($conn) . ")
    ");
    if (!$stmt) {
        error_log('Preparing forum report lookup: ' . mysqli_error($conn));
        jsonResponse(500, ['success' => false, 'message' => 'Could not check the report.']);
    }
    mysqli_stmt_bind_param($stmt, 'i', $reportId);
    mysqli_stmt_execute($stmt);
    $row = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);

    return $row ? (int)$row['user_id'] : null;
}

/**
 * Counts the upvotes or comments of one report, so the page can update
 * its numbers without reloading.
 */
function countForReport(mysqli $conn, string $table, int $reportId): int
{
    // SECURITY: the table name cannot be bound as a parameter, so it is whitelisted.
    if (!in_array($table, ['report_upvotes', 'report_comments'], true)) {
        return 0;
    }
    $stmt = mysqli_prepare($conn, "SELECT COUNT(*) AS total FROM {$table} WHERE report_id = ?");
    mysqli_stmt_bind_param($stmt, 'i', $reportId);
    mysqli_stmt_execute($stmt);
    $total = (int)mysqli_fetch_assoc(mysqli_stmt_get_result($stmt))['total'];
    mysqli_stmt_close($stmt);

    return $total;
}

/**
 * Reads a positive whole-number ID (e.g. report_id) from GET or POST.
 * Returns null if it is missing or invalid.
 */
function readPositiveId(int $source, string $name): ?int
{
    $id = filter_input($source, $name, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    return is_int($id) ? $id : null;
}

/**
 * Stops the request unless it was sent with POST (used by actions that change data).
 */
function requirePost(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        jsonResponse(405, ['success' => false, 'message' => 'Method not allowed. Use POST.']);
    }
}

/**
 * Turns the saved photo_path (e.g. "a.jpg,b.jpg") into a list of photos.
 * Only created if helpers.php doesn't already have it (avoids a "Cannot redeclare" crash).
 */
if (!function_exists('splitPhotoPaths')) {
    function splitPhotoPaths(?string $photoPath): array
    {
        if ($photoPath === null || trim($photoPath) === '') {
            return [];
        }
        $paths = array_map('trim', explode(',', $photoPath));
        return array_values(array_filter($paths, fn($path) => $path !== ''));
    }
}