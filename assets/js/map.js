"use strict";

/**
 * UCSI Safety Road - Report map
 * Purpose : Let the user pick a road issue location inside the UCSI campus
 *           reporting areas and write it into the hidden lat/lng fields.
 * Needs   : Leaflet (global L) and an element with id="map".
 * Uses    : reportForm, latitude, longitude, latitudeDisplay, longitudeDisplay,
 *           zoneSelect, recenterBtn, clearPinBtn (skipped if missing).
 */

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

// Status message created under the map box.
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

// Display the street map by default.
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
let selectedMarker = null;   // Store the currently selected marker.
let campusGeoJSON  = null;   // Store the downloaded campus GeoJSON data.
let campusLayer    = null;   // Store the Leaflet layer containing campus boundaries.
let addressRequest = 0;      // ignore out-of-date address replies.
let campusBounds   = null;   // Store the boundaries of the campus areas.
let hasFittedOnce  = false;  // Check whether the map has fitted the campus boundary into view.

// =========================================
// Load Campus Boundary
// =========================================

// Function to load the campus boundary from the GeoJSON file.
async function loadCampusBoundary() {
    try {
        // Request the GeoJSON file from the specified path.
        const response = await fetch(CAMPUS_GEOJSON_URL, { cache: "no-store" });
        // Display the response status in the browser console for debugging.
        console.log("Campus GeoJSON response:", response.status, CAMPUS_GEOJSON_URL);

        // Check whether the file was loaded successfully.
        if (!response.ok) {
            throw new Error(`Unable to load GeoJSON. HTTP status: ${response.status}`);
        }

        // Convert the response into JavaScript data.
        const data = await response.json();
        // Check that the data is a FeatureCollection with at least one feature.
        if (data.type !== "FeatureCollection" ||
            !Array.isArray(data.features) ||
            data.features.length === 0) {
            throw new Error("The GeoJSON file does not contain valid polygon features.");
        }

        // Store the campus boundary data for location validation.
        campusGeoJSON = data;

        // Convert the GeoJSON data into a Leaflet map layer.
        campusLayer = L.geoJSON(campusGeoJSON, {
            interactive: true,
            // Set the appearance of the campus boundary.
            style: () => ({
                color: "#15803d",
                weight: 4,
                opacity: 1,
                fillColor: "#22c55e",
                fillOpacity: 0.25
            }),
            // Add a tooltip showing the name of each campus area.
            onEachFeature: function (feature, layer) {
                layer.bindTooltip(
                    feature.properties?.name || "UCSI Campus Allowed Reporting Area",
                    { sticky: true, direction: "top", opacity: 0.95 }
                );
            }
        }).addTo(map);

        // Populate the "Jump to Area" dropdown from the GeoJSON features.
        if (zoneSelect) {
            zoneSelect.innerHTML = '<option value="all">Full Campus View</option>';
            // Loop through each campus area.
            campusLayer.getLayers().forEach(function (layer, index) {
                const name = layer.feature?.properties?.name || `Campus Area ${index + 1}`;   // Get the area name or generate a default name.
                // Create a new dropdown option.
                const option = document.createElement("option");
                option.value = String(index);
                option.textContent = name;
                zoneSelect.appendChild(option);  // Add the option into the dropdown.
            });
        }

        // Remove the keyboard-focus outline on the polygons (tooltip still works).
        campusLayer.eachLayer(function (layer) {
            const el = layer.getElement();
            if (el) {
                el.removeAttribute("tabindex");
                el.style.outline = "none";
            }
        });

        // Calculate the overall boundaries of the campus areas.
        campusBounds = campusLayer.getBounds();
        // Adjust the map to display all campus reporting areas.
        if (campusBounds.isValid()) {
            if (map.getSize().x > 0) {
                map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
                hasFittedOnce = true;
            }
            map.setMaxBounds(campusBounds.pad(0.7));  // Restrict map movement to an area around the campus.
        }

        // Inform the user that the campus boundary has loaded successfully.
        showMapStatus("Campus boundary loaded. Select a location inside any green area.", "info");
    } catch (error) {
        // Display the error in the browser console.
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
        // Get the current and previous polygon coordinates.
        // GeoJSON coordinates are stored as [longitude, latitude].
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        // Check whether a horizontal line from the selected point crosses the current polygon edge.
        if ((yi > latitude) !== (yj > latitude) &&
            longitude < (xj - xi) * (latitude - yi) / (yj - yi) + xi) {
            inside = !inside;  // Change the inside status whenever an edge is crossed.
        }
    }
    return inside;  // Return true if the point is inside the polygon ring.
}

// A Polygon contains an outer boundary and may also contain holes.
function pointInsideGeoJSONPolygon(latitude, longitude, polygon) {
    if (!Array.isArray(polygon) || polygon.length === 0) return false;                    // Return false if the polygon data is empty or invalid.
    if (!pointInsideRing(latitude, longitude, polygon[0])) return false;                  // First, check whether the point is inside the outer boundary.
    return !polygon.slice(1).some(hole => pointInsideRing(latitude, longitude, hole));    // Exclude points located inside any holes of the polygon.
}

// Check whether the selected location is inside any permitted campus area.
function isInsideCampus(latitude, longitude) {
    // Return false if the campus GeoJSON has not been loaded.
    if (!campusGeoJSON || !Array.isArray(campusGeoJSON.features)) return false;

    // Check each feature in the GeoJSON file.
    return campusGeoJSON.features.some(function (feature) {
        const g = feature.geometry;
        if (!g || !g.type || !g.coordinates) return false;  // Ignore invalid geometry data.
        if (g.type === "Polygon") {                         // Check normal Polygon geometry. 
            return pointInsideGeoJSONPolygon(latitude, longitude, g.coordinates);
        }
        // Check MultiPolygon geometry, which contains multiple polygons.
        if (g.type === "MultiPolygon") {
            return g.coordinates.some(p => pointInsideGeoJSONPolygon(latitude, longitude, p));
        }
        return false;  // Return false for unsupported geometry types.
    });
}

// =========================================
// Marker and Coordinate Helpers
// =========================================

// Function to place a marker at the selected location.
function placeMarker(latitude, longitude) {
    if (selectedMarker !== null) map.removeLayer(selectedMarker);   // Remove the previous marker if one already exists.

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
    // Save the coordinates into the hidden form input fields.
    if (latitudeInput)    latitudeInput.value    = lat;
    if (longitudeInput)   longitudeInput.value   = lng;
    // Display the selected coordinates on the webpage.
    if (latitudeDisplay)  latitudeDisplay.textContent  = lat;
    if (longitudeDisplay) longitudeDisplay.textContent = lng;
    // Add a CSS class to highlight the selected coordinates.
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
    // Clear the hidden coordinate input fields.
    if (latitudeInput)    latitudeInput.value    = "";
    if (longitudeInput)   longitudeInput.value   = "";
    // Reset the displayed coordinates.
    if (latitudeDisplay)  latitudeDisplay.textContent  = "Not selected";
    if (longitudeDisplay) longitudeDisplay.textContent = "Not selected";
    // Remove the highlighting CSS class.
    if (latitudeDisplay)  latitudeDisplay.classList.remove("selected");
    if (longitudeDisplay) longitudeDisplay.classList.remove("selected");
    addressRequest++;      // Ignore the reply from any pending address lookup.
    showMapStatus("Select a location inside any green campus area.", "info");
}

// =========================================
// Reverse Geocoding (Address of the Picked Spot)
// =========================================

// Function to retrieve the address using latitude and longitude.
async function getAddress(latitude, longitude) {
    // Build the Nominatim reverse geocoding API URL.
    const url = "https://nominatim.openstreetmap.org/reverse" +
        "?format=jsonv2" +
        `&lat=${encodeURIComponent(latitude)}` +
        `&lon=${encodeURIComponent(longitude)}` +
        "&zoom=18&addressdetails=1";

    // Send a request to the Nominatim API.    
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    // Check whether the address request was successful.
    if (!response.ok) throw new Error(`Address request failed with status ${response.status}.`);

    // Convert the API response into JavaScript data.
    const data = await response.json();
    // Return the readable address if one is available.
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
        // Display an error message if the location is outside the allowed area.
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

    placeMarker(latitude, longitude);              // Place a marker at the valid selected location.
    updateCoordinateFields(latitude, longitude);   // Save the selected latitude and longitude into the form.

    showMapStatus("Valid campus location selected. Retrieving its address...", "success");   // Inform the user that the address is being retrieved.

    // Generate a new request number for this address lookup.
    const myRequest = ++addressRequest;

    try {
        const address = await getAddress(latitude, longitude);   // Retrieve the readable address from Nominatim.
        if (myRequest !== addressRequest) return true;           // Ignore the response if the user has selected another location.
        // Display the retrieved address or an alternative success message.
        showMapStatus(
            address
                ? `Selected location: ${address}.`
                : "Valid location selected. The exact address could not be identified, " +
                  "but the coordinates were saved.",
            "success"
        );
    } catch (error) {
        console.error("Reverse geocoding error:", error);   // Display the reverse geocoding error in the browser console.
        // Ignore outdated requests.
        if (myRequest !== addressRequest) return true;
        // Inform the user that the coordinates were saved even though the address service is unavailable.
        showMapStatus(
            "Valid location selected. The address service is unavailable, " +
            "but the coordinates were saved.",
            "success"
        );
    }
    return true;   // Return true because the selected campus location was accepted.
}

map.on("click", function (event) {
    // Get the latitude and longitude of the clicked location.
    // Pass the coordinates to chooseLocation() for campus boundary validation.
    chooseLocation(event.latlng.lat, event.latlng.lng, event.latlng);
});

map.on("resize", function () {
    // Check whether the map has not fitted the campus boundary yet, the campus boundary is available, and the map has a valid width.
    if (!hasFittedOnce && campusBounds && campusBounds.isValid() && map.getSize().x > 0) {
        // Adjust the map to display the full campus boundary.
        map.fitBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        hasFittedOnce = true;   // Record that the campus boundary has been fitted into view.
    }
});

// =========================================
// Map Toolbar: Jump to Area, Recenter, Clear Pin
// =========================================

// Check whether the area dropdown exists.
if (zoneSelect) {
    // Listen for changes when the user selects an area.
    zoneSelect.addEventListener("change", function () {
        if (!campusLayer) return;     // Stop if the campus boundary layer has not loaded.
        if (this.value === "all") {   // Check whether the user selected the Full Campus View option.
            // Display all campus reporting areas.
            if (campusBounds && campusBounds.isValid()) {
                map.flyToBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
            }
            return;
        }
        const layers = campusLayer.getLayers();     // Get all campus area layers.
        const chosen = layers[Number(this.value)];  // Get the selected area using its dropdown index.
        // Zoom into the selected campus area if it exists.
        if (chosen && chosen.getBounds) {
            map.flyToBounds(chosen.getBounds(), { padding: [20, 20], maxZoom: 19 });
        }
    });
}

// Check whether the recenter button exists.
if (recenterButton) {
    // Listen for clicks on the recenter button.
    recenterButton.addEventListener("click", function () {
        // Return the map view to show all campus reporting areas.
        if (campusBounds && campusBounds.isValid()) {
            map.flyToBounds(campusBounds, { padding: [25, 25], maxZoom: 18 });
        }
        if (zoneSelect) zoneSelect.value = "all";  // Reset the dropdown to Full Campus View.
    });
}

// Check whether the clear pin button exists.
if (clearPinButton) {
    clearPinButton.addEventListener("click", function () {  // Listen for clicks on the clear pin button.
        resetMapSelection();                                // Remove the selected marker and clear the coordinates.
    });
}

// =========================================
// Form: Clear Map Selection on Reset
// =========================================

// Check whether the report form exists.
if (reportForm) {
    reportForm.addEventListener("reset", function () {     // Listen for the form reset event.
        window.setTimeout(resetMapSelection, 0);           // Clear the map selection after the browser resets the form fields.
    });
}

// =========================================
// Start
// =========================================
loadCampusBoundary();  // Start loading the UCSI campus boundary GeoJSON file.