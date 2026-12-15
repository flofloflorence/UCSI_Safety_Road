<?php
/**
 * UCSI Safety Road - Campus area helpers
 * Purpose : Check whether a point is inside the allowed campus polygons.
 * Note    : GeoJSON stores points as [longitude, latitude].
 */

// Load the GeoJSON file as an array (null if missing or invalid)
function load_campus_area($file) {
    if (!is_file($file)) {
        return null;
    }
    $data = json_decode(file_get_contents($file), true);
    return is_array($data) ? $data : null;
}

// Ray casting: is the point inside one ring? Ring = list of [lng, lat]
function point_in_ring($lat, $lng, $ring) {
    $inside = false;
    $n = count($ring);
    for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
        $xi = $ring[$i][0]; $yi = $ring[$i][1];
        $xj = $ring[$j][0]; $yj = $ring[$j][1];
        if ((($yi > $lat) !== ($yj > $lat))
            && ($lng < ($xj - $xi) * ($lat - $yi) / ($yj - $yi) + $xi)) {
            $inside = !$inside;
        }
    }
    return $inside;
}

// Polygon = [outer ring, hole, hole, ...]; true if inside the outer ring and not in a hole.
function point_in_polygon($lat, $lng, $polygon) {
    if (!is_array($polygon) || empty($polygon) || !point_in_ring($lat, $lng, $polygon[0])) {
        return false;
    }
    for ($k = 1; $k < count($polygon); $k++) {
        if (point_in_ring($lat, $lng, $polygon[$k])) {
            return false;   // inside a hole
        }
    }
    return true;
}

// Is the point inside any Polygon or MultiPolygon in the loaded GeoJSON data?
function in_allowed_area($lat, $lng, $data) {
    // Reject invalid coordinates
    if (!is_numeric($lat) || !is_numeric($lng)
        || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
        return false;
    }
    // No boundary loaded = reject everything (fails closed).
    if (!$data || empty($data['features'])) {
        return false;
    }
    foreach ($data['features'] as $f) {
        $g = $f['geometry'] ?? null;
        // Skip malformed geometry.
        if (!$g || empty($g['type']) || empty($g['coordinates']) || !is_array($g['coordinates'])) {
            continue;
        }
        if ($g['type'] === 'Polygon' && point_in_polygon($lat, $lng, $g['coordinates'])) {
            return true;
        }
        if ($g['type'] === 'MultiPolygon') {
            foreach ($g['coordinates'] as $poly) {
                if (point_in_polygon($lat, $lng, $poly)) return true;
            }
        }
    }
    return false;
}