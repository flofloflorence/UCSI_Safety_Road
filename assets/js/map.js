"use strict";

//Let the user pick a road issue location inside the UCSI campus reporting areas.

// =========================================
// Configuration
// =========================================

// Use the configured GeoJSON path or the default file path.
const CAMPUS_GEOJSON_URL = window.CAMPUS_GEOJSON_URL || "../assets/geojson/UCSI-Campus.geojson";
// Default map centre (latitude, longitude) of UCSI campus.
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

// Stop the script if the map container cannot be found.
if (!mapElement) {
    throw new Error('Leaflet initialization failed: element with id="map" was not found.');
}

const mapStatus = document.createElement("p");
mapStatus.id = "mapStatus";
mapStatus.className = "map-status info";
mapStatus.textContent = "Loading the UCSI campus reporting boundary...";
mapElement.parentElement.insertAdjacentElement("afterend", mapStatus);

// Function to update the map status message.
function showMapStatus(message, type = "info") {
    mapStatus.textContent = message;
    mapStatus.className = `map-status ${type}`;
}

// =========================================
// Map and Tile Layers (Street + Satellite)
// =========================================

// Create the Leaflet map and set its initial position and zoom levels.
const map = L.map("map", {
    center: DEFAULT_MAP_CENTRE,
    zoom: 18,
    minZoom: 16,
    maxZoom: 20
});

// Define the normal street map using OpenStreetMap.
const streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxNativeZoom: 19,
    maxZoom: 20,
    attribution: "&copy; OpenStreetMap contributors"
});

// Define the satellite map using Esri imagery.
const satelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxNativeZoom: 18, maxZoom: 20, attribution: "Tiles &copy; Esri" }
);

streetLayer.addTo(map);

// Add a layer control so users can switch between street and satellite views.
L.control.layers(
    { "Street Map": streetLayer, "Satellite View": satelliteLayer },
    null,
    { position: "topright" }
).addTo(map);

// =========================================
// State
// =========================================
let selectedMarker = null;   // Store currently selected marker.
let campusGeoJSON  = null;   // Store downloaded campus GeoJSON data.
let campusLayer    = null;   // Store Leaflet layer containing campus boundaries.
let addressRequest = 0;      // Track address requests to ignore older responses.
let campusBounds   = null;   // Store the boundaries of the campus areas.
let hasFittedOnce  = false;  // Track whether the map has already adjusted to show the campus boundary.

// =========================================
// Load Campus Boundary
// =========================================

// Function to load the campus boundary from the GeoJSON file.
async function loadCampusBoundary() {
    try {
        const response = await fetch(CAMPUS_GEOJSON_URL, { cache: "no-store" });
        console.log("Campus GeoJSON response:", response.status, CAMPUS_GEOJSON_URL);

        // Check whether the file was loaded successfully.
        if (!response.ok) {
            throw new Error(`Unable to load GeoJSON. HTTP status: ${response.status}`);
        }

        const data = await response.json();
        // Check that the data is a FeatureCollection with at least one feature.
        if (data.type !== "FeatureCollection" ||
            !Array.isArray(data.features) ||
            data.features.length === 0) {
            throw new Error("The GeoJSON file does not contain valid polygon features.");
        }

        campusGeoJSON = data;

        // Convert the GeoJSON data into a Leaflet map layer.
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

        // Add the campus areas to the "Jump to Area" dropdown.
        if (zoneSelect) {
            zoneSelect.innerHTML = '<option value="all">Full Campus View</option>';
            // Go through each campus area and create a dropdown option.
            campusLayer.getLayers().forEach(function (layer, index) {
                const name = layer.feature?.properties?.name || `Campus Area ${index + 1}`;
                const option = document.createElement("option");
                option.value = String(index);
                option.textContent = name;
                zoneSelect.appendChild(option);
            });
        }

        campusLayer.eachLayer(function (layer) {
            const el = layer.getElement();
            if (el) {
                el.removeAttribute("tabindex");
                el.style.outline = "none";
            }
        });

        campusBounds = campusLayer.getBounds();
        // Adjust the map to display all campus reporting areas.
        if (campusBounds.isValid()) {
            if (map.getSize().x > 0) {
                map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
                hasFittedOnce = true;
            }
            map.setMaxBounds(campusBounds.pad(0.7));
        }

        // Inform the user that the campus boundary has loaded successfully.
        showMapStatus("Campus boundary loaded. Select a location inside any green area.", "info");
    } catch (error) {
        // Display error
        console.error("Campus boundary loading error:", error);
        campusGeoJSON = null;  // Reset the campus data if loading fails.
        // Show an error message to the user.
        showMapStatus(
            "The campus boundary could not be loaded. Please check the GeoJSON path and browser console.",
            "error"
        );
    }
}

// =========================================
// Boundary Validation (Point-in-Polygon)
// =========================================

// Check whether a selected coordinate is inside a polygon ring.
function pointInsideRing(latitude, longitude, ring) {
    let inside = false;
    // Loop through every edge of the polygon.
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

// Check if the point is inside the polygon but not inside any holes.
function pointInsideGeoJSONPolygon(latitude, longitude, polygon) {
    if (!Array.isArray(polygon) || polygon.length === 0) return false;                    // Return false if the polygon data is empty or invalid.
    if (!pointInsideRing(latitude, longitude, polygon[0])) return false;                  // First, check whether the point is inside the outer boundary.
    return !polygon.slice(1).some(hole => pointInsideRing(latitude, longitude, hole));    // Exclude points located inside any holes of the polygon.
}

// Check whether the selected location is inside any permitted campus area.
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

// Function to place a marker at the selected location.
function placeMarker(latitude, longitude) {
    if (selectedMarker !== null) map.removeLayer(selectedMarker);

    // Create a new marker using the selected latitude and longitude.
    selectedMarker = L.marker([latitude, longitude], {
        title: "Selected road issue location"
    }).addTo(map);

    // Display a popup when the marker is placed.
    selectedMarker
        .bindPopup("<strong>Selected Road Issue Location</strong><br>" +
                   "This location is within the permitted campus area.")
        .openPopup();
}

// Function to update the coordinate fields in the report form.
function updateCoordinateFields(latitude, longitude) {
    // Convert latitude and longitude into six decimal places.
    const lat = latitude.toFixed(6);
    const lng = longitude.toFixed(6);
    if (latitudeInput)    latitudeInput.value    = lat;
    if (longitudeInput)   longitudeInput.value   = lng;
    if (latitudeDisplay)  latitudeDisplay.textContent  = lat;
    if (longitudeDisplay) longitudeDisplay.textContent = lng;
    if (latitudeDisplay)  latitudeDisplay.classList.add("selected");
    if (longitudeDisplay) longitudeDisplay.classList.add("selected");
}

// Function to clear the selected location.
function resetMapSelection() {
    // Remove the marker from the map if it exists.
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
    addressRequest++;
    showMapStatus("Select a location inside any green campus area.", "info");
}

// =========================================
// Reverse Geocoding (Address of the Picked Spot)
// =========================================

// Function to retrieve the address using latitude and longitude.
async function getAddress(latitude, longitude) {
    // Prepare the API URL to find the address from the selected coordinates.
    const url = "https://nominatim.openstreetmap.org/reverse" +
        "?format=jsonv2" +
        `&lat=${encodeURIComponent(latitude)}` +
        `&lon=${encodeURIComponent(longitude)}` +
        "&zoom=18&addressdetails=1";

    // Send a request to the Nominatim API.    
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error(`Address request failed with status ${response.status}.`);

    // Convert the API response into JavaScript data.
    const data = await response.json();
    return (typeof data.display_name === "string" && data.display_name.trim() !== "")
        ? data.display_name.trim()
        : null;
}

// =========================================
// Choose a Location (Map Click)
// =========================================

// Function to validate and select a location.
async function chooseLocation(latitude, longitude, latlngForPopup) {
    // Check whether the campus boundary has finished loading.
    if (campusGeoJSON === null) {
        showMapStatus("Please wait while the campus boundary loads.", "info");
        return false;
    }

    // Check whether the selected location is inside the campus.
    if (!isInsideCampus(latitude, longitude)) {
        showMapStatus(
            "Invalid location. Please select a location inside one of the green campus areas.",
            "error"
        );
        // Display a popup showing that the selected location is not permitted.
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
        if (myRequest !== addressRequest) return true;
        showMapStatus(
            address
                ? `Selected location: ${address}.`
                : "Valid location selected. The exact address could not be identified, " +
                  "but the coordinates were saved.",
            "success"
        );
    } catch (error) {
        console.error("Reverse geocoding error:", error);
        // Ignore outdated requests.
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
    // Adjust the map to show the campus boundary if it has not been fitted yet.
    if (!hasFittedOnce && campusBounds && campusBounds.isValid() && map.getSize().x > 0) {
        map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        hasFittedOnce = true;
    }
});

// =========================================
// Map Toolbar: Jump to Area, Recenter, Clear Pin
// =========================================

// Check whether the area dropdown exists.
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

// Check whether the recenter button exists.
if (recenterButton) {
    recenterButton.addEventListener("click", function () {
        if (campusBounds && campusBounds.isValid()) {
            map.flyToBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        }
        if (zoneSelect) zoneSelect.value = "all";
    });
}

// Check whether the clear pin button exists.
if (clearPinButton) {
    clearPinButton.addEventListener("click", function () {
        resetMapSelection();
    });
}

// =========================================
// Form: Clear Map Selection on Reset
// =========================================

// Check whether the report form exists.
if (reportForm) {
    reportForm.addEventListener("reset", function () {
        window.setTimeout(resetMapSelection, 0);
    });
}

// =========================================
// Start loading the UCSI campus boundary GeoJSON file.
// =========================================
loadCampusBoundary();