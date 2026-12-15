<?php
// saves a signed-in user's road report and photo evidence

require_once __DIR__ . '/../includes/auth_guard.php';
require_once __DIR__ . '/../includes/helpers.php';

// only signed-in users can submit reports
requireRoleJson(['user']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['success' => false, 'message' => 'Method not allowed. Use POST.']);
}

// retrieve and validate the submitted form data
$categoryId = filter_input(INPUT_POST, 'category', FILTER_VALIDATE_INT);
$descriptionInput = filter_input(INPUT_POST, 'description', FILTER_UNSAFE_RAW);
$description = is_string($descriptionInput) ? trim($descriptionInput) : '';
$lat = filter_input(INPUT_POST, 'latitude', FILTER_VALIDATE_FLOAT);
$lng = filter_input(INPUT_POST, 'longitude', FILTER_VALIDATE_FLOAT);

// check that the category and description are provided
if (!$categoryId || $categoryId < 1 || $description === '') {
    jsonResponse(400, ['success' => false, 'message' => 'Select an issue category and enter a description.']);
}
// limit the description to 300 characters
if (mb_strlen($description) > 300) {
    jsonResponse(400, ['success' => false, 'message' => 'Description exceeds the 300 character limit.']);
}
// check that the latitude and longitude are valid
if (!is_float($lat) || !is_float($lng) || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
    jsonResponse(400, ['success' => false, 'message' => 'Select a valid location on the map.']);
}


require_once __DIR__ . '/../includes/geo.php';

// only allow reports submitted within the UCSI campus area
$campusArea = load_campus_area(__DIR__ . '/../assets/geojson/UCSI-Campus.geojson');
if (!in_allowed_area($lat, $lng, $campusArea)) {
    jsonResponse(400, ['success' => false, 'message' => 'Selected location must be inside the UCSI campus reporting area.']);
}

// retrieve the uploaded photos
$photos = $_FILES['photo'] ?? [];
$temporaryFiles = $photos['tmp_name'] ?? [];

// ensure at least one photo is attached
if (!is_array($temporaryFiles) || !$temporaryFiles) {
    jsonResponse(400, ['success' => false, 'message' => 'Attach at least one photo as evidence.']);
}
// sllow a maximum of six photos
if (count($temporaryFiles) > 6) {
    jsonResponse(400, ['success' => false, 'message' => 'You can attach up to 6 photos.']);
}

// define the supported image formats
$extensionsByMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
$fileInfo = new finfo(FILEINFO_MIME_TYPE);
$validatedPhotos = [];

// validate all photos before moving them into the upload folder
foreach ($temporaryFiles as $index => $path) {
    $number = count($validatedPhotos) + 1;
    $size = $photos['size'][$index] ?? 0;
    if (($photos['error'][$index] ?? null) !== UPLOAD_ERR_OK || !is_string($path) || !is_uploaded_file($path)) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number could not be uploaded."]);
    }
    // Each photo must not exceed 10 MB.
    if ($size < 1 || $size > 10 * 1024 * 1024) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number must be 10 MB or smaller and contain an image."]);
    }
    // Check the actual MIME type to ensure the file uses a supported image format.
    $extension = $extensionsByMime[$fileInfo->file($path)] ?? null;
    if ($extension === null) {
        jsonResponse(400, ['success' => false, 'message' => "Photo $number must be a JPG, PNG, GIF, or WebP image."]);
    }
    $validatedPhotos[] = ['path' => $path, 'extension' => $extension];
}

// connect to the database
require_once __DIR__ . '/../config/db_connect.php';

// check whether the selected category exists in the database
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
// check whether the selected category was found in the database
$categoryExists = mysqli_stmt_num_rows($categoryStmt) > 0;
mysqli_stmt_close($categoryStmt);

if (!$categoryExists) {
    jsonResponse(400, ['success' => false, 'message' => 'Select a valid issue category.']);
}

// SQL statement to save the report details
$reportStmt = mysqli_prepare($conn, '
    INSERT INTO reports (user_id, category_id, description, photo_path, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?)
');
if (!$reportStmt) {
    error_log('Preparing a new report: ' . mysqli_error($conn));
    jsonResponse(500, ['success' => false, 'message' => 'Could not save the report.']);
}

// set the directory where uploaded photos will be stored
$uploadDirectory = __DIR__ . '/../assets/uploads/';

if (!is_dir($uploadDirectory) && !@mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
    jsonResponse(500, ['success' => false, 'message' => 'Could not prepare photo storage.']);
}


$userId = currentUserId();
$savedPhotos = [];
try {
    // move each validated photo into the upload directory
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
    foreach ($savedPhotos as $filename) {
        if (!@unlink($uploadDirectory . $filename)) {
            error_log('Could not remove an unsaved report photo: ' . $filename);
        }
    }
    error_log('Submitting a report: ' . $error->getMessage());
    jsonResponse(500, ['success' => false, 'message' => 'Could not save the report or its photos.']);
}

// close the database statement and connection
mysqli_stmt_close($reportStmt);
mysqli_close($conn);

jsonResponse(201, ['success' => true, 'message' => 'Report submitted successfully!', 'report_id' => $reportId]);
