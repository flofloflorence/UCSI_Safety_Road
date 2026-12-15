<?php

// Admin API to update report status
require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
}

// Check CSRF token
$token = $_POST['csrf_token'] ?? '';

if (empty($_SESSION['admin_csrf']) || !is_string($token) ||
    !hash_equals($_SESSION['admin_csrf'], $token)) {
    jsonResponse(403, [
        'success' => false,
        'message' => 'Invalid security token.'
    ]);
}

// Get and validate input
$reportId = filter_var($_POST['report_id'] ?? null, FILTER_VALIDATE_INT);
$action = $_POST['action'] ?? '';
$remarksInput = $_POST['remarks'] ?? '';
$remarks = is_string($remarksInput) ? trim($remarksInput) : '';

if (!$reportId || $reportId < 1) {
    jsonResponse(400, [
        'success' => false,
        'message' => 'Invalid report ID.'
    ]);
}

if (!is_string($action) ||
    !in_array($action, ['progress', 'resolve', 'reject'], true)) {
    jsonResponse(400, [
        'success' => false,
        'message' => 'Invalid action.'
    ]);
}

if ($remarks === '' || mb_strlen($remarks) > 500) {
    jsonResponse(400, [
        'success' => false,
        'message' => 'Enter remarks of 1 to 500 characters.'
    ]);
}

// Allowed report status changes
$transitions = [
    'progress' => [
        'from' => 'assigned',
        'to' => 'in progress',
        'label' => 'Started repair'
    ],
    'resolve' => [
        'from' => 'in progress',
        'to' => 'resolved',
        'label' => 'Resolved report'
    ],
    'reject' => [
        'from' => 'pending approval',
        'to' => 'invalid',
        'label' => 'Rejected report'
    ]
];

$transition = $transitions[$action];

$savedPhoto = null;
$relativePhotoPath = null;
$tempPhoto = null;
$extension = null;

// Validate repair photo for resolved reports
if ($action === 'resolve') {
    $photo = $_FILES['repair_photo'] ?? null;

    if (!$photo ||
        ($photo['error'] ?? null) !== UPLOAD_ERR_OK ||
        !is_string($photo['tmp_name'] ?? null) ||
        !is_uploaded_file($photo['tmp_name'])) {
        jsonResponse(400, [
            'success' => false,
            'message' => 'Please upload a valid repair photo.'
        ]);
    }

    // Check photo size
    if ($photo['size'] < 1 || $photo['size'] > 5 * 1024 * 1024) {
        jsonResponse(400, [
            'success' => false,
            'message' => 'Repair photo must be 5 MB or smaller.'
        ]);
    }

    $tempPhoto = $photo['tmp_name'];

    // Check image type
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mimeType = $finfo->file($tempPhoto);

    $allowedTypes = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp'
    ];

    if (!isset($allowedTypes[$mimeType]) ||
        @getimagesize($tempPhoto) === false) {
        jsonResponse(400, [
            'success' => false,
            'message' => 'Only JPG, PNG and WebP images are allowed.'
        ]);
    }

    $extension = $allowedTypes[$mimeType];
}

require_once __DIR__ . '/../config/db_connect.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $conn->begin_transaction();

    // Lock report before updating
    $stmt = $conn->prepare("
        SELECT status FROM reports
        WHERE id = ? FOR UPDATE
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

    // Check current report status
    if ($report['status'] !== $transition['from']) {
        $conn->rollback();

        jsonResponse(409, [
            'success' => false,
            'message' => 'Report status has changed. Please refresh.'
        ]);
    }

    // Save repair photo and resolution details
    if ($action === 'resolve') {
        $uploadDirectory = __DIR__ . '/../assets/uploads/';

        if (!is_dir($uploadDirectory) &&
            !mkdir($uploadDirectory, 0755, true) &&
            !is_dir($uploadDirectory)) {
            throw new RuntimeException('Unable to create upload directory.');
        }

        // Generate unique filename
        $fileName = 'repair_' . $reportId . '_' .
            bin2hex(random_bytes(12)) . '.' . $extension;

        $targetPath = $uploadDirectory . $fileName;

        if (!move_uploaded_file($tempPhoto, $targetPath)) {
            throw new RuntimeException('Unable to save repair photo.');
        }

        $savedPhoto = $targetPath;
        $relativePhotoPath = 'assets/uploads/' . $fileName;

        // Insert resolution record
        $stmt = $conn->prepare("
            INSERT INTO resolutions (report_id, after_photo_path, remarks)
            VALUES (?, ?, ?)
        ");

        $stmt->bind_param("iss", $reportId, $relativePhotoPath, $remarks);
        $stmt->execute();
    }

    // Record admin action history
    $adminName = $_SESSION['username'] ?? 'Admin';

    $history = "[" . date('Y-m-d H:i:s') . "] " .
        $adminName . " - " . $transition['label'] .
        "\nRemarks: " . $remarks . "\n";

    $newStatus = $transition['to'];

    // Update report status and remarks
    $stmt = $conn->prepare("
        UPDATE reports
        SET status = ?,
            admin_remarks = CONCAT(COALESCE(admin_remarks, ''), ?),
            updated_at = NOW()
        WHERE id = ?
    ");

    $stmt->bind_param("ssi", $newStatus, $history, $reportId);
    $stmt->execute();

    // Save changes
    $conn->commit();

    jsonResponse(200, [
        'success' => true,
        'message' => 'Report status updated successfully.',
        'status' => $newStatus
    ]);

} catch (Throwable $error) {
    $conn->rollback();

    // Remove uploaded photo if update fails
    if ($savedPhoto && is_file($savedPhoto)) {
        @unlink($savedPhoto);
    }

    error_log($error->getMessage());

    jsonResponse(500, [
        'success' => false,
        'message' => 'Unable to update report status.'
    ]);
}