<?php
/**
 * Saves a signed-in user's road report and photo evidence.
 */

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

requireRoleJson(['user']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['success' => false, 'message' => 'Method not allowed. Use POST.']);
}

$categoryId = filter_input(INPUT_POST, 'category', FILTER_VALIDATE_INT);
$descriptionInput = filter_input(INPUT_POST, 'description', FILTER_UNSAFE_RAW);
$description = is_string($descriptionInput) ? trim($descriptionInput) : '';
$lat = filter_input(INPUT_POST, 'latitude', FILTER_VALIDATE_FLOAT);
$lng = filter_input(INPUT_POST, 'longitude', FILTER_VALIDATE_FLOAT);

if (!$categoryId || $categoryId < 1 || $description === '') {
    jsonResponse(400, ['success' => false, 'message' => 'Select an issue category and enter a description.']);
}
if (mb_strlen($description) > 300) {
    jsonResponse(400, ['success' => false, 'message' => 'Description exceeds the 300 character limit.']);
}
if (!is_float($lat) || !is_float($lng) || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
    jsonResponse(400, ['success' => false, 'message' => 'Select a valid location on the map.']);
}

require_once __DIR__ . '/../includes/geo.php';

$campusArea = load_campus_area(__DIR__ . '/../assets/geojson/UCSI-Campus.geojson');
if (!in_allowed_area($lat, $lng, $campusArea)) {
    jsonResponse(400, ['success' => false, 'message' => 'Selected location must be inside the UCSI campus reporting area.']);
}

$photos = $_FILES['photo'] ?? [];
$temporaryFiles = $photos['tmp_name'] ?? [];
if (!is_array($temporaryFiles) || !$temporaryFiles) {
    jsonResponse(400, ['success' => false, 'message' => 'Attach at least one photo as evidence.']);
}
if (count($temporaryFiles) > 6) {
    jsonResponse(400, ['success' => false, 'message' => 'You can attach up to 6 photos.']);
}

// Validate the entire selection before moving any files into the gallery.
$extensionsByMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
$fileInfo = new finfo(FILEINFO_MIME_TYPE);
$validatedPhotos = [];
foreach ($temporaryFiles as $index => $path) {
    $number = count($validatedPhotos) + 1;
    $size = $photos['size'][$index] ?? 0;
    if (($photos['error'][$index] ?? null) !== UPLOAD_ERR_OK || !is_string($path) || !is_uploaded_file($path)) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number could not be uploaded."]);
    }
    if ($size < 1 || $size > 10 * 1024 * 1024) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number must be 10 MB or smaller and contain an image."]);
    }
    $extension = $extensionsByMime[$fileInfo->file($path)] ?? null;
    if ($extension === null) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number must be a JPG, PNG, GIF, or WebP image."]);
    }
    $validatedPhotos[] = ['path' => $path, 'extension' => $extension];
}

require_once __DIR__ . '/../config/db_connect.php';

$categoryStmt = mysqli_prepare($conn, 'SELECT id FROM categories WHERE id = ?');
if (!$categoryStmt) {
    error_log('Preparing report category lookup: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not verify the selected category.']);
}
mysqli_stmt_bind_param($categoryStmt, 'i', $categoryId);
if (!mysqli_stmt_execute($categoryStmt) || !mysqli_stmt_store_result($categoryStmt)) {
    error_log('Loading report category: ' . mysqli_stmt_error($categoryStmt));
    jsonResponse(500, ['success' => false, 'message' => 'Could not verify the selected category.']);
}
$categoryExists = mysqli_stmt_num_rows($categoryStmt) > 0;
mysqli_stmt_close($categoryStmt);
if (!$categoryExists) {
    jsonResponse(400, ['success' => false, 'message' => 'Select a valid issue category.']);
}

$reportStmt = mysqli_prepare($conn, '
    INSERT INTO reports (user_id, category_id, description, photo_path, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?)
');
if (!$reportStmt) {
    error_log('Preparing a new report: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not save the report.']);
}

$uploadDirectory = __DIR__ . '/../assets/uploads/';
if (!is_dir($uploadDirectory) && !@mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
    jsonResponse(500, ['success' => false, 'message' => 'Could not prepare photo storage.']);
}

$userId = currentUserId();
$savedPhotos = [];
try {
    foreach ($validatedPhotos as $photo) {
        $filename = 'report_' . $userId . '_' . bin2hex(random_bytes(12)) . '.' . $photo['extension'];
        if (!@move_uploaded_file($photo['path'], $uploadDirectory . $filename)) {
            throw new RuntimeException('Could not move a report photo to storage.');
        }
        $savedPhotos[] = $filename;
    }

    $photoPaths = implode(',', array_map(fn($filename) => 'assets/uploads/' . $filename, $savedPhotos));
    mysqli_stmt_bind_param($reportStmt, 'iissdd', $userId, $categoryId, $description, $photoPaths, $lat, $lng);
    if (!mysqli_stmt_execute($reportStmt)) {
        throw new RuntimeException(mysqli_stmt_error($reportStmt));
    }
    $reportId = mysqli_insert_id($conn);
} catch (Exception $error) {
    // Remove this request's photos if their report could not be saved.
    foreach ($savedPhotos as $filename) {
        if (!@unlink($uploadDirectory . $filename)) {
            error_log('Could not remove an unsaved report photo: ' . $filename);
        }
    }
    error_log('Submitting a report: ' . $error->getMessage());
    jsonResponse(500, ['success' => false, 'message' => 'Could not save the report or its photos.']);
}

mysqli_stmt_close($reportStmt);
mysqli_close($conn);
jsonResponse(201, ['success' => true, 'message' => 'Report submitted successfully!', 'report_id' => $reportId]);
