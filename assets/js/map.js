"use strict";

/**
 * UCSI Safety Road - Report map
 * Purpose : Let the user pick a road issue location inside the UCSI campus
 *           reporting areas and write it into the hidden lat/lng fields.
 * Needs   : ids reportForm, map, latitude, longitude, latitudeDisplay,
 *           longitudeDisplay (zoneSelect, recenterBtn, clearPinBtn are optional).
 */

// =========================================
// Configuration
// =========================================
const CAMPUS_GEOJSON_URL = window.CAMPUS_GEOJSON_URL || "../assets/geojson/UCSI-Campus.geojson";
const DEFAULT_MAP_CENTRE = [3.079548, 101.733216];

// =========================================
// Page Elements and Status Bar
// =========================================
const mapElement       = document.getElementById("map");
const latitudeInput    = document.getElementById("latitude");
const longitudeInput   = document.getElementById("longitude");
const latitudeDisplay  = document.getElementById("latitudeDisplay");
const longitudeDisplay = document.getElementById("longitudeDisplay");
const reportForm       = document.getElementById("reportForm");
const zoneSelect       = document.getElementById("zoneSelect");
const recenterButton   = document.getElementById("recenterBtn");
const clearPinButton   = document.getElementById("clearPinBtn");

if (!mapElement) {
    throw new Error('Leaflet initialization failed: element with id="map" was not found.');
}

// Status message created under the map box
const mapStatus = document.createElement("p");
mapStatus.id = "mapStatus";
mapStatus.className = "map-status info";
mapStatus.textContent = "Loading the UCSI campus reporting boundary...";
mapElement.parentElement.insertAdjacentElement("afterend", mapStatus);

function showMapStatus(message, type = "info") {
    mapStatus.textContent = message;
    mapStatus.className = `map-status ${type}`;
}

// =========================================
// Map and Tile Layers (Street + Satellite)
// =========================================
const map = L.map("map", {
    center: DEFAULT_MAP_CENTRE,
    zoom: 18,
    minZoom: 16,
    maxZoom: 20
});

const streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxNativeZoom: 19,
    maxZoom: 20,
    attribution: "&copy; OpenStreetMap contributors"
});

const satelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxNativeZoom: 18, maxZoom: 20, attribution: "Tiles &copy; Esri" }
);

streetLayer.addTo(map);

L.control.layers(
    { "Street Map": streetLayer, "Satellite View": satelliteLayer },
    null,
    { position: "topright" }
).addTo(map);

// =========================================
// State
// =========================================
let selectedMarker = null;
let campusGeoJSON  = null;
let campusLayer    = null;
let addressRequest = 0;     // ignore out-of-date address replies
let campusBounds   = null;
let hasFittedOnce  = false;

// =========================================
// Load Campus Boundary
// =========================================
async function loadCampusBoundary() {
    try {
        const response = await fetch(CAMPUS_GEOJSON_URL, { cache: "no-store" });
        console.log("Campus GeoJSON response:", response.status, CAMPUS_GEOJSON_URL);

        if (!response.ok) {
            throw new Error(`Unable to load GeoJSON. HTTP status: ${response.status}`);
        }

        const data = await response.json();
        if (data.type !== "FeatureCollection" ||
            !Array.isArray(data.features) ||
            data.features.length === 0) {
            throw new Error("The GeoJSON file does not contain valid polygon features.");
        }

        campusGeoJSON = data;

        campusLayer = L.geoJSON(campusGeoJSON, {
            interactive: true,
            style: () => ({
                color: "#15803d",
                weight: 4,
                opacity: 1,
                fillColor: "#22c55e",
                fillOpacity: 0.25
            }),
            onEachFeature: function (feature, layer) {
                layer.bindTooltip(
                    feature.properties?.name || "UCSI Campus Allowed Reporting Area",
                    { sticky: true, direction: "top", opacity: 0.95 }
                );
            }
        }).addTo(map);

        // Populate the "Jump to Area" dropdown from the GeoJSON features
        if (zoneSelect) {
            zoneSelect.innerHTML = '<option value="all">Full Campus View</option>';
            campusLayer.getLayers().forEach(function (layer, index) {
                const name = layer.feature?.properties?.name || `Campus Area ${index + 1}`;
                const option = document.createElement("option");
                option.value = String(index);
                option.textContent = name;
                zoneSelect.appendChild(option);
            });
        }

        // Remove the keyboard-focus outline on the polygons (tooltip still works)
        campusLayer.eachLayer(function (layer) {
            const el = layer.getElement();
            if (el) {
                el.removeAttribute("tabindex");
                el.style.outline = "none";
            }
        });

        campusBounds = campusLayer.getBounds();
        if (campusBounds.isValid()) {
            if (map.getSize().x > 0) {
                map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
                hasFittedOnce = true;
            }
            map.setMaxBounds(campusBounds.pad(0.7));
        }

        showMapStatus("Campus boundary loaded. Select a location inside any green area.", "info");
    } catch (error) {
        console.error("Campus boundary loading error:", error);
        campusGeoJSON = null;
        showMapStatus(
            "The campus boundary could not be loaded. Please check the GeoJSON path and browser console.",
            "error"
        );
    }
}

// =========================================
// Boundary Validation (Point-in-Polygon)
// =========================================
function pointInsideRing(latitude, longitude, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if ((yi > latitude) !== (yj > latitude) &&
            longitude < (xj - xi) * (latitude - yi) / (yj - yi) + xi) {
            inside = !inside;
        }
    }
    return inside;
}

// Polygon = [outer ring, hole, hole, ...]
function pointInsideGeoJSONPolygon(latitude, longitude, polygon) {
    if (!Array.isArray(polygon) || polygon.length === 0) return false;
    if (!pointInsideRing(latitude, longitude, polygon[0])) return false;
    return !polygon.slice(1).some(hole => pointInsideRing(latitude, longitude, hole));
}

function isInsideCampus(latitude, longitude) {
    if (!campusGeoJSON || !Array.isArray(campusGeoJSON.features)) return false;

    return campusGeoJSON.features.some(function (feature) {
        const g = feature.geometry;
        if (!g || !g.type || !g.coordinates) return false;
        if (g.type === "Polygon") {
            return pointInsideGeoJSONPolygon(latitude, longitude, g.coordinates);
        }
        if (g.type === "MultiPolygon") {
            return g.coordinates.some(p => pointInsideGeoJSONPolygon(latitude, longitude, p));
        }
        return false;
    });
}

// =========================================
// Marker and Coordinate Helpers
// =========================================
function placeMarker(latitude, longitude) {
    if (selectedMarker !== null) map.removeLayer(selectedMarker);

    selectedMarker = L.marker([latitude, longitude], {
        title: "Selected road issue location"
    }).addTo(map);

    selectedMarker
        .bindPopup("<strong>Selected Road Issue Location</strong><br>" +
                   "This location is within the permitted campus area.")
        .openPopup();
}

function updateCoordinateFields(latitude, longitude) {
    const lat = latitude.toFixed(6);
    const lng = longitude.toFixed(6);
    if (latitudeInput)    latitudeInput.value    = lat;
    if (longitudeInput)   longitudeInput.value   = lng;
    if (latitudeDisplay)  latitudeDisplay.textContent  = lat;
    if (longitudeDisplay) longitudeDisplay.textContent = lng;
    if (latitudeDisplay)  latitudeDisplay.classList.add("selected");
    if (longitudeDisplay) longitudeDisplay.classList.add("selected");
}

function resetMapSelection() {
    if (selectedMarker !== null) {
        map.removeLayer(selectedMarker);
        selectedMarker = null;
    }
    if (latitudeInput)    latitudeInput.value    = "";
    if (longitudeInput)   longitudeInput.value   = "";
    if (latitudeDisplay)  latitudeDisplay.textContent  = "Not selected";
    if (longitudeDisplay) longitudeDisplay.textContent = "Not selected";
    if (latitudeDisplay)  latitudeDisplay.classList.remove("selected");
    if (longitudeDisplay) longitudeDisplay.classList.remove("selected");
    addressRequest++;                       // cancel any pending address lookup
    showMapStatus("Select a location inside any green campus area.", "info");
}

// =========================================
// Reverse Geocoding (Address of the Picked Spot)
// =========================================
async function getAddress(latitude, longitude) {
    const url = "https://nominatim.openstreetmap.org/reverse" +
        "?format=jsonv2" +
        `&lat=${encodeURIComponent(latitude)}` +
        `&lon=${encodeURIComponent(longitude)}` +
        "&zoom=18&addressdetails=1";

    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error(`Address request failed with status ${response.status}.`);

    const data = await response.json();
    return (typeof data.display_name === "string" && data.display_name.trim() !== "")
        ? data.display_name.trim()
        : null;
}

// =========================================
// Choose a Location (Map Click)
// Returns True if the Location was Accepted.
// =========================================
async function chooseLocation(latitude, longitude, latlngForPopup) {
    if (campusGeoJSON === null) {
        showMapStatus("Please wait while the campus boundary loads.", "info");
        return false;
    }

    if (!isInsideCampus(latitude, longitude)) {
        showMapStatus(
            "Invalid location. Please select a location inside one of the green campus areas.",
            "error"
        );
        L.popup()
            .setLatLng(latlngForPopup || [latitude, longitude])
            .setContent("<strong>Location not permitted</strong><br>" +
                        "Select a location inside any green reporting area.")
            .openOn(map);
        return false;
    }

    placeMarker(latitude, longitude);
    updateCoordinateFields(latitude, longitude);

    showMapStatus("Valid campus location selected. Retrieving its address...", "success");

    const myRequest = ++addressRequest;

    try {
        const address = await getAddress(latitude, longitude);
        if (myRequest !== addressRequest) return true;      // a newer click happened
        showMapStatus(
            address
                ? `Selected location: ${address}.`
                : "Valid location selected. The exact address could not be identified, " +
                  "but the coordinates were saved.",
            "success"
        );
    } catch (error) {
        console.error("Reverse geocoding error:", error);
        if (myRequest !== addressRequest) return true;
        showMapStatus(
            "Valid location selected. The address service is unavailable, " +
            "but the coordinates were saved.",
            "success"
        );
    }
    return true;
}

map.on("click", function (event) {
    chooseLocation(event.latlng.lat, event.latlng.lng, event.latlng);
});

map.on("resize", function () {
    if (!hasFittedOnce && campusBounds && campusBounds.isValid() && map.getSize().x > 0) {
        map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        hasFittedOnce = true;
    }
});

// =========================================
// Map Toolbar: Jump to Area, Recenter, Clear Pin
// =========================================
if (zoneSelect) {
    zoneSelect.addEventListener("change", function () {
        if (!campusLayer) return;
        if (this.value === "all") {
            if (campusBounds && campusBounds.isValid()) {
                map.flyToBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
            }
            return;
        }
        const layers = campusLayer.getLayers();
        const chosen = layers[Number(this.value)];
        if (chosen && chosen.getBounds) {
            map.flyToBounds(chosen.getBounds(), { padding: [20, 20], maxZoom: 19 });
        }
    });
}

if (recenterButton) {
    recenterButton.addEventListener("click", function () {
        if (campusBounds && campusBounds.isValid()) {
            map.flyToBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        }
        if (zoneSelect) zoneSelect.value = "all";
    });
}

if (clearPinButton) {
    clearPinButton.addEventListener("click", function () {
        resetMapSelection();
    });
}

// =========================================
// Form: Clear Map Selection on Reset
// =========================================
if (reportForm) {
    reportForm.addEventListener("reset", function () {
        window.setTimeout(resetMapSelection, 0);
    });
}

// =========================================
// Start
// =========================================
loadCampusBoundary();