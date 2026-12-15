<?php
// shared functions for the forum APIs
// helpers.php and db_connect must be loaded first

// statuses shown on the forum (resolved and invalid reports are hidden, not deleted)
const FORUM_STATUSES = ['pending approval', 'assigned', 'in progress'];

// max comment length
const FORUM_COMMENT_LIMIT = 500;

// build the status list for SQL from the constant above
function forumStatusSql(mysqli $conn): string
{
    $quoted = array_map(
        fn($status) => "'" . mysqli_real_escape_string($conn, $status) . "'",
        FORUM_STATUSES
    );
    return implode(',', $quoted);
}

// return the report owner's id if the report is on the forum, else null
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

// count upvotes or comments for one report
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

// read a positive id from GET or POST, null if invalid
function readPositiveId(int $source, string $name): ?int
{
    $id = filter_input($source, $name, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    return is_int($id) ? $id : null;
}

// only allow POST requests
function requirePost(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        jsonResponse(405, ['success' => false, 'message' => 'Method not allowed. Use POST.']);
    }
}

// split photo_path ("a.jpg,b.jpg") into a list
// only defined if helpers.php does not have it already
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