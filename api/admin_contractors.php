<?php
/** Read-only contractor directory and report history for administrators. */
require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';
requireRoleJson(['admin']);
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(405, ['success' => false, 'message' => 'Method not allowed.']);
}
require_once __DIR__ . '/../config/db_connect.php';
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
try {
    // LEFT JOIN keeps contractors with no assignments in the directory.
    $result = $conn->query("
        SELECT c.id AS company_id, c.company_name,
               r.id AS report_id, r.description, r.status, r.created_at,
               cat.name AS category
        FROM companies c
        LEFT JOIN report_company rc ON rc.company_id = c.id
        LEFT JOIN reports r ON r.id = rc.report_id
        LEFT JOIN categories cat ON cat.id = r.category_id
        ORDER BY c.id, r.created_at DESC, r.id DESC
    ");
    $companies = [];
    while ($row = $result->fetch_assoc()) {
        $id = (int)$row['company_id'];
        if (!isset($companies[$id])) {
            $companies[$id] = [
                'id' => $id, 'company_name' => $row['company_name'],
                'active_tasks' => 0, 'completed_tasks' => 0, 'history' => []
            ];
        }
        if ($row['report_id'] === null) continue;
        if (in_array($row['status'], ['assigned', 'in progress'], true)) {
            $companies[$id]['active_tasks']++;
        }
        if ($row['status'] === 'resolved') $companies[$id]['completed_tasks']++;
        $companies[$id]['history'][] = [
            'id' => (int)$row['report_id'], 'category' => $row['category'],
            'description' => $row['description'], 'status' => $row['status'],
            'created_at' => $row['created_at']
        ];
    }
    $conn->close();
    jsonResponse(200, ['success' => true, 'username' => $_SESSION['username'] ?? 'Admin',
        'companies' => array_values($companies)]);
} catch (Throwable $error) {
    error_log($error->getMessage());
    jsonResponse(500, ['success' => false, 'message' => 'Unable to load contractors.']);
}
