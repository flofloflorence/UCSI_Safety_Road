
<?php

/**
 * Admin Contractor Assignment API
 * GET: Retrieve contractors and current assignments.
 * POST: Assign contractors to a pending report.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['admin']);

require_once __DIR__ . '/../config/db_connect.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$method = $_SERVER['REQUEST_METHOD'];

// Create CSRF token for secure admin operations
if (empty($_SESSION['admin_csrf'])) {
    $_SESSION['admin_csrf'] = bin2hex(random_bytes(32));
}

/* ==========================================================
   GET - Retrieve contractor information
   ========================================================== */

if ($method === 'GET') {

    $reportId = filter_input(
        INPUT_GET,
        'report_id',
        FILTER_VALIDATE_INT
    );

    if (!$reportId || $reportId < 1) {
        jsonResponse(400, [
            'success' => false,
            'message' => 'Invalid report ID.'
        ]);
    }

    try {

        // Check whether the report exists
        $stmt = $conn->prepare(
            "SELECT status FROM reports WHERE id = ?"
        );

        $stmt->bind_param("i", $reportId);
        $stmt->execute();

        $report = $stmt->get_result()->fetch_assoc();

        if (!$report) {
            jsonResponse(404, [
                'success' => false,
                'message' => 'Report not found.'
            ]);
        }

        // Retrieve companies and existing assignments
        $stmt = $conn->prepare("
            SELECT
                c.id,
                c.company_name,
                CASE
                    WHEN rc.company_id IS NULL THEN 0
                    ELSE 1
                END AS is_assigned
            FROM companies c
            LEFT JOIN report_company rc
                ON c.id = rc.company_id
                AND rc.report_id = ?
            ORDER BY c.company_name
        ");

        $stmt->bind_param("i", $reportId);
        $stmt->execute();

        $result = $stmt->get_result();

        $companies = [];

        while ($row = $result->fetch_assoc()) {
            $companies[] = $row;
        }

        jsonResponse(200, [
            'success' => true,
            'companies' => $companies,
            'status' => $report['status'],
            'csrf_token' => $_SESSION['admin_csrf']
        ]);

    } catch (Throwable $error) {

        error_log($error->getMessage());

        jsonResponse(500, [
            'success' => false,
            'message' => 'Unable to load contractors.'
        ]);
    }
}

/* ==========================================================
   POST - Assign selected contractors
   ========================================================== */

if ($method !== 'POST') {
    jsonResponse(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
}

$data = json_decode(
    file_get_contents('php://input'),
    true
);

if (!is_array($data)) {
    jsonResponse(400, [
        'success' => false,
        'message' => 'Invalid request.'
    ]);
}

// Verify CSRF token
$token = $data['csrf_token'] ?? '';

if (!is_string($token) ||
    !hash_equals($_SESSION['admin_csrf'], $token)) {

    jsonResponse(403, [
        'success' => false,
        'message' => 'Invalid security token.'
    ]);
}

// Validate report ID
$reportId = filter_var(
    $data['report_id'] ?? null,
    FILTER_VALIDATE_INT
);

// Validate contractor selection
$companyIds = $data['company_ids'] ?? [];

$remarksInput = $data['remarks'] ?? '';
$remarks = is_string($remarksInput)
    ? trim($remarksInput)
    : '';

if (!$reportId ||
    $reportId < 1 ||
    !is_array($companyIds) ||
    count($companyIds) < 1 ||
    count($companyIds) > 100) {

    jsonResponse(400, [
        'success' => false,
        'message' => 'Select at least one valid contractor.'
    ]);
}

$validatedIds = [];

foreach ($companyIds as $companyId) {

    $id = filter_var(
        $companyId,
        FILTER_VALIDATE_INT
    );

    if (!$id || $id < 1) {
        jsonResponse(400, [
            'success' => false,
            'message' => 'Invalid contractor selected.'
        ]);
    }

    $validatedIds[] = $id;
}

$companyIds = array_unique($validatedIds);

if ($remarks === '' || mb_strlen($remarks) > 500) {

    jsonResponse(400, [
        'success' => false,
        'message' => 'Enter remarks of 1 to 500 characters.'
    ]);
}

try {

    // Transaction prevents incomplete assignments
    $conn->begin_transaction();

    // Lock report to prevent simultaneous assignments
    $stmt = $conn->prepare("
        SELECT status
        FROM reports
        WHERE id = ?
        FOR UPDATE
    ");

    $stmt->bind_param("i", $reportId);
    $stmt->execute();

    $report = $stmt->get_result()->fetch_assoc();

    if (!$report) {

        $conn->rollback();

        jsonResponse(404, [
            'success' => false,
            'message' => 'Report not found.'
        ]);
    }

    // Only pending reports can be assigned
    if ($report['status'] !== 'pending approval') {

        $conn->rollback();

        jsonResponse(409, [
            'success' => false,
            'message' => 'This report is no longer pending.'
        ]);
    }

    $companyNames = [];

    $checkCompany = $conn->prepare("
        SELECT company_name
        FROM companies
        WHERE id = ?
    ");

    $insertAssignment = $conn->prepare("
        INSERT INTO report_company
            (report_id, company_id)
        VALUES (?, ?)
    ");

    foreach ($companyIds as $companyId) {

        // Check contractor exists
        $checkCompany->bind_param("i", $companyId);
        $checkCompany->execute();

        $company = $checkCompany
            ->get_result()
            ->fetch_assoc();

        if (!$company) {

            $conn->rollback();

            jsonResponse(400, [
                'success' => false,
                'message' => 'Contractor not found.'
            ]);
        }

        $companyNames[] = $company['company_name'];

        // Insert relationship into junction table
        $insertAssignment->bind_param(
            "ii",
            $reportId,
            $companyId
        );

        $insertAssignment->execute();
    }

    // Prepare administrator action history
    $adminName = $_SESSION['username'] ?? 'Admin';

    $history =
        "[" . date('Y-m-d H:i:s') . "] " .
        $adminName . " assigned report to: " .
        implode(', ', $companyNames) .
        "\nRemarks: " . $remarks . "\n";

    // Update report status and preserve previous remarks
    $stmt = $conn->prepare("
        UPDATE reports
        SET
            status = 'assigned',
            admin_remarks = CONCAT(
                COALESCE(admin_remarks, ''),
                ?
            ),
            updated_at = NOW()
        WHERE id = ?
    ");

    $stmt->bind_param(
        "si",
        $history,
        $reportId
    );

    $stmt->execute();

    // Save all changes
    $conn->commit();

    jsonResponse(200, [
        'success' => true,
        'message' => 'Contractors assigned successfully.'
    ]);

} catch (Throwable $error) {

    $conn->rollback();

    error_log($error->getMessage());

    jsonResponse(500, [
        'success' => false,
        'message' => 'Unable to assign contractors.'
    ]);
}