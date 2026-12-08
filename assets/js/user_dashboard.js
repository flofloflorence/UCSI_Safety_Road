/**
 * UCSI Road Work/Damage Reporting System - User Portal Front-End Logic
 * Used by : user/dashboard.html
 * Purpose : Session check, loading dashboard data (JSON), tab switching, photo
 *           selection, AJAX report submission, alert/logout modals and the
 *           report details modal for the user portal.
 *
 * SECURITY / VALIDATION:
 * 1. Client-side checks: image type only, 10MB per photo, max 6 photos, required fields.
 * 2. DOM-based XSS prevention: user data is inserted with textContent, never innerHTML.
 * 3. Separation of Concerns: styling is done with CSS classes, not inline styles.
 */
document.addEventListener("DOMContentLoaded", function () {
    const API_BASE = "../api/";
    const badgeClasses = {
        "pending approval": "status-pending",
        assigned: "status-assigned",
        "in progress": "status-progress",
        resolved: "status-resolved",
        invalid: "status-invalid"
    };

    async function fetchJSON(url, options) {
        const response = await fetch(url, { cache: "no-store", ...options });
        if (response.status === 401 || response.status === 403) {
            window.location.replace("../login.html?error=unauthorized");
            throw new Error("Session ended.", { cause: "unauthorized" });
        }
        const data = await response.json().catch(() => {
            throw new Error("Server error (" + response.status + ").");
        });
        if (!response.ok || data.success !== true) {
            throw new Error(data.message || "Server error (" + response.status + ").");
        }
        return data;
    }

    function el(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text != null) element.textContent = text;
        return element;
    }

    function icon(className) {
        const element = el("i", className);
        element.setAttribute("aria-hidden", "true");
        return element;
    }

    function getStatusBadgeClass(status) {
        return badgeClasses[status] || "";
    }

    function toTitleCase(text) {
        return String(text).replace(/\b\w/g, letter => letter.toUpperCase());
    }

    function toAssetUrl(path) {
        const url = new URL(String(path).replace(/^\.\.\//, ""), new URL("../", location.href));
        return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    }

    // ==========================================
    // 1. ALERT MODAL (success / error messages)
    // ==========================================
    const uploadAlertModal = document.getElementById("uploadAlertModal");
    const uploadAlertTitle = document.getElementById("uploadAlertTitle");
    const uploadAlertIcon = document.getElementById("uploadAlertIcon");
    const uploadAlertMessage = document.getElementById("uploadAlertMessage");
    const closeUploadAlert = document.getElementById("closeUploadAlert");

    let alertTrigger;

    /**
     * Shows a custom alert instead of the browser's default alert().
     * Exposed on window so forum.js can reuse it.
     */
    window.showUploadAlert = function (message, title = "Upload Error", isSuccess = false) {
        if (!uploadAlertModal) return;
        if (!uploadAlertModal.classList.contains("active")) alertTrigger = document.activeElement;
        uploadAlertTitle.textContent = title;
        uploadAlertMessage.textContent = message;

        uploadAlertIcon.classList.remove("upload-alert-success", "upload-alert-error");
        uploadAlertIcon.textContent = isSuccess ? "✓" : "!";
        uploadAlertIcon.classList.add(isSuccess ? "upload-alert-success" : "upload-alert-error");

        uploadAlertModal.classList.add("active");
        document.body.classList.add("modal-open");
        closeUploadAlert.focus();
    };

    function hideUploadAlert() {
        uploadAlertModal.classList.remove("active");
        if (!document.querySelector(".view-report-modal.active")) {
            document.body.classList.remove("modal-open");
        }
        alertTrigger?.focus();
    }

    if (closeUploadAlert) {
        closeUploadAlert.addEventListener("click", hideUploadAlert);
    }
    if (uploadAlertModal) {
        uploadAlertModal.addEventListener("click", function (event) {
            if (event.target === uploadAlertModal) hideUploadAlert();
        });
    }

    // ==========================================
    // 2. MULTI-PHOTO FILE MANAGEMENT
    // ==========================================
    const photoInput = document.getElementById("photo");
    const selectedPhotoInfo = document.getElementById("selectedPhotoInfo");
    const maxPhotos = 6;
    const maxPhotoSize = 10 * 1024 * 1024; // 10MB
    const photoTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
    let selectedPhotoFiles = [];
    let photoPreviewUrls = [];

    function updatePhotoInputFiles() {
        if (!photoInput) return;
        const dataTransfer = new DataTransfer();
        selectedPhotoFiles.forEach(file => dataTransfer.items.add(file));
        photoInput.files = dataTransfer.files;
    }

    /** Release old preview URLs when a selection is removed or the form is reset. */
    function displaySelectedPhotos() {
        photoPreviewUrls.forEach(url => URL.revokeObjectURL(url));
        photoPreviewUrls = [];
        if (!selectedPhotoInfo) return;
        selectedPhotoInfo.textContent = "";

        if (selectedPhotoFiles.length === 0) {
            selectedPhotoInfo.textContent = "No photos selected.";
            return;
        }

        const heading = document.createElement("strong");
        heading.textContent = selectedPhotoFiles.length + " of " + maxPhotos + " photos selected";
        const list = document.createElement("ul");

        selectedPhotoFiles.forEach((file, index) => {
            const item = document.createElement("li");
            const preview = el("img", "selected-photo-preview");
            preview.src = URL.createObjectURL(file);
            preview.alt = "";
            photoPreviewUrls.push(preview.src);
            item.append(preview, el("span", "selected-photo-name", file.name));

            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "remove-photo-btn";
            removeBtn.textContent = "Remove";
            removeBtn.setAttribute("aria-label", "Remove " + file.name);
            removeBtn.addEventListener("click", function () {
                selectedPhotoFiles.splice(index, 1);
                updatePhotoInputFiles();
                displaySelectedPhotos();
                const nextButton = selectedPhotoInfo.querySelectorAll(".remove-photo-btn")[Math.min(index, selectedPhotoFiles.length - 1)];
                (nextButton || photoInput).focus();
            });

            item.appendChild(removeBtn);
            list.appendChild(item);
        });

        selectedPhotoInfo.appendChild(heading);
        selectedPhotoInfo.appendChild(list);
    }

    if (photoInput) {
        // VALIDATION: image type, size and count are checked before anything is uploaded
        photoInput.addEventListener("change", function () {
            const newPhotos = Array.from(photoInput.files);

            for (const photo of newPhotos) {
                const supportedType = photo.type ? photoTypes.has(photo.type) : /\.(jpe?g|png|gif|webp)$/i.test(photo.name);
                if (!supportedType) {
                    showUploadAlert("Choose a JPG, PNG, GIF, or WebP photo.");
                    updatePhotoInputFiles();
                    return;
                }
                if (photo.size > maxPhotoSize || photo.size === 0) {
                    showUploadAlert("Each photo must contain an image and be 10 MB or smaller.");
                    updatePhotoInputFiles();
                    return;
                }
            }
            if (selectedPhotoFiles.length + newPhotos.length > maxPhotos) {
                showUploadAlert("You can upload a maximum of 6 photos only.");
                updatePhotoInputFiles();
                return;
            }

            selectedPhotoFiles = selectedPhotoFiles.concat(newPhotos);
            updatePhotoInputFiles();
            displaySelectedPhotos();
        });
    }

    // ==========================================
    // 3. AJAX REPORT SUBMISSION (no page reload)
    // ==========================================
    const reportForm = document.getElementById("reportForm");
    const submitBtn = document.getElementById("submitBtn");
    const mapAvailability = document.getElementById("reportMapAvailability");
    let mapScript;

    // The map is supplied by the campus map module. Loading it on demand lets the
    // dashboard and report history work even when that module is unavailable.
    function showReportMap() {
        const mapContainer = document.getElementById("map").parentElement;
        const showUnavailable = () => {
            mapContainer.hidden = true;
            submitBtn.disabled = true;
            mapAvailability.hidden = false;
            mapAvailability.textContent = "The campus map is unavailable. Reopen New Report to try again.";
        };
        if (!window.L) {
            showUnavailable();
            return;
        }
        if (mapScript) {
            if (mapScript.dataset.loaded === "true") map.invalidateSize();
            return;
        }

        mapContainer.hidden = false;
        mapAvailability.hidden = false;
        mapAvailability.textContent = "Loading the campus map…";
        submitBtn.disabled = true;
        mapScript = document.createElement("script");
        mapScript.src = "../assets/js/map.js";
        mapScript.addEventListener("load", () => {
            if (!document.getElementById("map").classList.contains("leaflet-container")) {
                showUnavailable();
                return;
            }
            mapScript.dataset.loaded = "true";
            mapAvailability.hidden = true;
            submitBtn.disabled = false;
            map.invalidateSize();
        });
        mapScript.addEventListener("error", () => {
            mapScript.remove();
            mapScript = null;
            showUnavailable();
        });
        document.body.appendChild(mapScript);
    }

    function resetReportSubmissionForm() {
        if (!reportForm) return;
        reportForm.reset();

        selectedPhotoFiles = [];
        updatePhotoInputFiles();
        displaySelectedPhotos();

        if (window.L && typeof resetMapSelection === "function") {
            resetMapSelection();
        }
    }

    if (reportForm) {
        reportForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (submitBtn.disabled) return;

            const category = document.getElementById("category").value;
            const description = document.getElementById("description").value.trim();
            const latitude = document.getElementById("latitude").value;
            const longitude = document.getElementById("longitude").value;

            // VALIDATION: required fields before sending
            if (!category) { showUploadAlert("Please select an issue category."); return; }
            if (!description) { showUploadAlert("Please enter the issue description."); return; }
            if (selectedPhotoFiles.length === 0) { showUploadAlert("Please upload at least one photo."); return; }
            if (!latitude || !longitude) { showUploadAlert("Please select a valid location inside the campus reporting area."); return; }

            const formData = new FormData();
            formData.append("category", category);
            formData.append("description", description);
            formData.append("latitude", latitude);
            formData.append("longitude", longitude);
            selectedPhotoFiles.forEach(file => formData.append("photo[]", file));

            submitBtn.disabled = true;
            submitBtn.textContent = "Submitting…";

            try {
                const result = await fetchJSON(API_BASE + "user_submit_report.php", { method: "POST", body: formData });
                resetReportSubmissionForm();
                showUploadAlert("Report #RPT-" + result.report_id + " is awaiting approval. You can follow it in My Reports.", "Report submitted", true);
                alertTrigger = submitBtn;
                refreshDashboardAndReports();
                if (typeof window.loadForumPosts === "function") window.loadForumPosts();
            } catch (error) {
                const message = error instanceof TypeError || error.message.startsWith("Server error")
                    ? "The server did not confirm your submission. Your draft is still here. Check My Reports before trying again."
                    : error.message;
                showUploadAlert(message, "Could not submit report");
                alertTrigger = submitBtn;
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = "Submit Report";
            }
        });
    }

    // ==========================================
    // 3b. LOAD DASHBOARD DATA (JSON) AND RENDER
    // ==========================================
    let myReports = [];
    let dashboardRequestId = 0;
    const reportsBody = document.getElementById("myReportsBody");
    const reportSearch = document.getElementById("reportSearch");
    const reportStatusFilter = document.getElementById("reportStatusFilter");
    const clearReportFilters = document.getElementById("clearReportFilters");
    const reportResults = document.getElementById("reportResults");
    const viewLatestReport = document.getElementById("viewLatestReport");
    const dashboardError = document.getElementById("dashboardError");
    let categoryRequest;

    const statusBadgeIcons = {
        "pending approval": "fa-regular fa-clock",
        "assigned": "fa-solid fa-user-check",
        "in progress": "fa-solid fa-person-digging",
        "resolved": "fa-solid fa-circle-check",
        "invalid": "fa-solid fa-circle-xmark"
    };

    /** Loads the issue categories from the database into the submission dropdown. */
    async function loadCategories() {
        const select = document.getElementById("category");
        try {
            const data = await fetchJSON(API_BASE + "categories.php");
            data.categories.forEach(function (category) {
                const option = el("option", null, category.name);
                option.value = category.id;
                select.appendChild(option);
            });
        } catch (error) {
            showUploadAlert(error.message, "Unable to load categories", false);
        }
    }

    /** Re-renders the Dashboard and My Reports tabs with the latest data (no page reload). */
    async function refreshDashboardAndReports() {
        const requestId = ++dashboardRequestId;
        try {
            const data = await fetchJSON(API_BASE + "user_dashboard_data.php");
            if (requestId !== dashboardRequestId) return;
            myReports = data.reports;
            document.getElementById("welcomeName").textContent = data.username || "reporter";
            dashboardError.hidden = true;
            renderOverview(data);
            document.getElementById("countPending").textContent = data.counts.pending;
            document.getElementById("countAssigned").textContent = data.counts.assigned;
            document.getElementById("countProgress").textContent = data.counts.progress;
            document.getElementById("countResolved").textContent = data.counts.resolved;
            document.getElementById("countInvalid").textContent = data.counts.invalid;
            reportSearch.disabled = false;
            reportStatusFilter.disabled = false;
            renderMyReports();
            document.body.classList.remove("auth-pending");
        } catch (error) {
            if (requestId !== dashboardRequestId || error.cause === "unauthorized") return;
            console.error("Failed to load dashboard data:", error);
            dashboardError.hidden = false;
            if (reportSearch.disabled) {
                document.getElementById("campusActiveCount").textContent = "—";
                document.getElementById("latestReportSummary").textContent = "Could not load your latest report.";
                reportsBody.replaceChildren();
                showReportTableMessage("Could not load reports. Open My Reports again to retry.");
            } else {
                reportResults.textContent = "Could not refresh. Showing the last loaded reports.";
            }
            document.body.classList.remove("auth-pending");
        }
    }

    function renderOverview(data) {
        document.getElementById("campusActiveCount").textContent = data.campus.active_reports;
        const latestReport = myReports[0];
        document.getElementById("latestReportMeta").hidden = !latestReport;
        const summary = document.getElementById("latestReportSummary");
        if (!latestReport) {
            summary.textContent = "You have not submitted a road report yet.";
            return;
        }
        summary.textContent = "#RPT-" + latestReport.id + " · " + latestReport.category;
        const badge = document.getElementById("latestReportStatus");
        badge.className = "status-badge " + getStatusBadgeClass(latestReport.status);
        badge.textContent = toTitleCase(latestReport.status);
    }

    function showReportTableMessage(message) {
        const row = el("tr");
        const cell = el("td", "empty-state", message);
        cell.colSpan = 6;
        row.appendChild(cell);
        reportsBody.appendChild(row);
    }

    function renderMyReports() {
        const search = reportSearch.value.trim().toLowerCase().replace(/^#/, "");
        const status = reportStatusFilter.value;
        const matchingReports = myReports.filter(report =>
            (!status || report.status === status) &&
            ("rpt-" + report.id + " " + report.category.toLowerCase()).includes(search)
        );
        clearReportFilters.disabled = !reportSearch.value && !status;
        reportResults.textContent = "Showing " + matchingReports.length + " of " + myReports.length + " reports";
        reportsBody.replaceChildren();

        if (matchingReports.length === 0) {
            showReportTableMessage(myReports.length
                ? "No reports match your filters."
                : "No reports yet. Use New Report to report your first road issue.");
            return;
        }

        matchingReports.forEach(function (report) {
            const row = el("tr");

            const idCell = el("td");
            idCell.append(el("span", "report-table-id", "#RPT-" + report.id),
                el("span", "report-table-mobile-category", report.category));
            row.appendChild(idCell);
            row.appendChild(el("td", "report-table-secondary", report.category));
            row.appendChild(el("td", "report-table-secondary", report.lat + ", " + report.lng));

            const statusCell = el("td");
            const badge = el("span", "status-badge " + getStatusBadgeClass(report.status));
            badge.appendChild(icon(statusBadgeIcons[report.status] || "fa-solid fa-circle-info"));
            badge.appendChild(document.createTextNode(" " + toTitleCase(report.status)));
            statusCell.appendChild(badge);
            row.appendChild(statusCell);

            row.appendChild(el("td", "report-table-secondary", report.created_at));

            const actionCell = el("td");
            const viewBtn = el("button", "view-report-btn");
            viewBtn.type = "button";
            viewBtn.dataset.id = report.id;
            viewBtn.setAttribute("aria-label", "View report RPT-" + report.id);
            viewBtn.appendChild(icon("fa-solid fa-eye"));
            viewBtn.appendChild(document.createTextNode(" View"));
            actionCell.appendChild(viewBtn);
            row.appendChild(actionCell);

            reportsBody.appendChild(row);
        });
    }

    reportSearch.addEventListener("input", renderMyReports);
    reportStatusFilter.addEventListener("change", renderMyReports);
    clearReportFilters.addEventListener("click", function () {
        reportSearch.value = "";
        reportStatusFilter.value = "";
        reportSearch.focus();
        renderMyReports();
    });

    // ==========================================
    // 4. SIDEBAR TAB SWITCHING
    // ==========================================
    const sidebarLinks = document.querySelectorAll(".sidebar-link");
    const tabPanels = document.querySelectorAll(".tab-panel");

    sidebarLinks.forEach(link => {
        link.addEventListener("click", function () {
            const selectedTab = this.getAttribute("data-tab");

            sidebarLinks.forEach(item => {
                item.classList.remove("active");
                item.removeAttribute("aria-current");
            });
            tabPanels.forEach(panel => panel.classList.remove("active"));

            this.classList.add("active");
            this.setAttribute("aria-current", "true");
            const activePanel = document.getElementById(selectedTab);
            activePanel.classList.add("active");
            activePanel.querySelector("h1[tabindex], h2[tabindex]")?.focus();

            if (selectedTab === "newReportTab") {
                showReportMap();
                if (document.getElementById("category").options.length === 1 && !categoryRequest) {
                    categoryRequest = loadCategories().finally(() => { categoryRequest = null; });
                }
            }
            if (selectedTab === "myReportsTab") refreshDashboardAndReports();
        });
    });

    document.querySelectorAll("[data-open-tab]").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelector('.sidebar-link[data-tab="' + button.dataset.openTab + '"]').click();
        });
    });

    // ==========================================
    // 5. LOGOUT CONFIRMATION MODAL
    // ==========================================
    const openLogoutModal = document.getElementById("openLogoutModal");
    const closeLogoutModal = document.getElementById("closeLogoutModal");
    const logoutModal = document.getElementById("logoutModal");

    function hideLogoutModal() {
        logoutModal.classList.remove("active");
        document.body.classList.remove("modal-open");
    }

    if (openLogoutModal && logoutModal) {
        openLogoutModal.addEventListener("click", function (event) {
            event.preventDefault();
            logoutModal.classList.add("active");
            document.body.classList.add("modal-open");
        });
    }
    if (closeLogoutModal && logoutModal) {
        closeLogoutModal.addEventListener("click", hideLogoutModal);
    }
    if (logoutModal) {
        logoutModal.addEventListener("click", function (event) {
            if (event.target === logoutModal) hideLogoutModal();
        });
    }

    // ==========================================
    // 6. REPORT DETAILS MODAL (My Reports)
    // ==========================================
    const viewModal = document.getElementById("viewReportModal");
    const closeBtn1 = document.getElementById("closeViewModal");
    const closeBtn2 = document.getElementById("closeViewModalBtn");
    let reportTrigger;

    function closeViewModal() {
        viewModal.classList.remove("active");
        document.body.classList.remove("modal-open");
        const connectedTrigger = reportTrigger?.isConnected ? reportTrigger
            : reportsBody.querySelector('.view-report-btn[data-id="' + reportTrigger?.dataset.id + '"]');
        (connectedTrigger || reportSearch).focus();
    }

    if (closeBtn1) closeBtn1.addEventListener("click", closeViewModal);
    if (closeBtn2) closeBtn2.addEventListener("click", closeViewModal);
    if (viewModal) {
        viewModal.addEventListener("click", function (event) {
            if (event.target === viewModal) closeViewModal();
        });
    }

    // One click handler for every View button in My Reports (rows are rebuilt after each refresh)
    reportsBody.addEventListener("click", function (event) {
        const btn = event.target.closest(".view-report-btn");
        if (!btn || !viewModal) return;

        const report = myReports.find(item => item.id === Number(btn.dataset.id));
        if (!report) return;
        openReportModal(report, btn);
    });

    viewLatestReport.addEventListener("click", function () {
        if (myReports[0]) openReportModal(myReports[0], viewLatestReport);
    });

    document.addEventListener("keydown", function (event) {
        const alertOpen = uploadAlertModal.classList.contains("active");
        const reportOpen = viewModal.classList.contains("active");
        if (!alertOpen && !reportOpen) return;
        if (event.key === "Escape") {
            if (alertOpen) hideUploadAlert();
            else closeViewModal();
        }
        if (event.key !== "Tab") return;
        const controls = (alertOpen ? uploadAlertModal : viewModal).querySelectorAll("button, a[href]");
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    function openReportModal(report, trigger) {
        reportTrigger = trigger;
        const id = report.id;
        const category = report.category;
        const desc = report.description;
        const status = report.status;
        const date = report.created_at;
        const remarks = report.admin_remarks || "";
        const updated = report.updated_at;

        // PRIVACY: hide the internal repair photo file path from the remarks text
        const cleanedRemarks = remarks.replace(/\[Proof of Repair Photo\]:\s*\S+/i, "").trim();

        // SECURITY: textContent prevents DOM-based XSS
        document.getElementById("modalReportId").textContent = "#RPT-" + id;
        document.getElementById("modalReportCategory").textContent = category;
        document.getElementById("modalReportDesc").textContent = desc || "No description provided.";
        document.getElementById("modalReportDate").textContent = date;
        document.getElementById("modalReportLocation").textContent = report.lat == null || report.lng == null
            ? "Not recorded" : report.lat + ", " + report.lng;
        document.getElementById("modalReportRemarks").textContent = cleanedRemarks || "No administrator actions or remarks recorded yet.";
        document.getElementById("modalReportUpdated").textContent = updated || "No updates yet";

        const statusBadge = document.getElementById("modalReportStatus");
        statusBadge.textContent = status.toUpperCase();
        statusBadge.className = "status-badge " + getStatusBadgeClass(status);

        // Submitted photos: one photo fills the width, several are shown as thumbnails
        const photoContainer = document.getElementById("modalReportPhotos");
        photoContainer.textContent = "";
        const photoArray = report.photos;

        if (photoArray.length > 0) {
            photoArray.forEach((path, index) => {
                const img = document.createElement("img");
                img.src = toAssetUrl(path);
                img.alt = "";
                const link = el("a", "modal-report-photo " + (photoArray.length === 1 ? "modal-report-photo-single" : "modal-report-photo-multiple"));
                link.href = img.src;
                link.target = "_blank";
                link.rel = "noopener";
                link.setAttribute("aria-label", "Open evidence photo " + (index + 1) + " in a new tab");
                link.appendChild(img);
                photoContainer.appendChild(link);
            });
        } else {
            const empty = document.createElement("span");
            empty.className = "modal-empty-photo-text";
            empty.textContent = "No photo evidence uploaded.";
            photoContainer.appendChild(empty);
        }

        // Proof of repair photo (only for resolved reports)
        const oldRepairBox = document.getElementById("dynamicRepairPhotoBox");
        if (oldRepairBox) oldRepairBox.remove();

        // Repair photo comes from the resolutions table (report.repair_photo).
        // Older reports stored the path inside the remarks text instead, so that is the fallback.
        const match = remarks.match(/\[Proof of Repair Photo\]:\s*(\S+)/i);
        const repairPhotoPath = report.repair_photo || (match ? match[1] : null);
        if (status === "resolved" && repairPhotoPath) {
            const repairBox = document.createElement("div");
            repairBox.id = "dynamicRepairPhotoBox";
            repairBox.className = "repair-photo-box";

            const title = document.createElement("strong");
            title.className = "repair-photo-title";
            title.textContent = "Verified Proof of Repair (Admin Evidence):";

            const repairImg = document.createElement("img");
            repairImg.src = toAssetUrl(repairPhotoPath);
            repairImg.alt = "";
            repairImg.className = "repair-photo-img";
            const repairLink = el("a", "repair-photo-link");
            repairLink.href = repairImg.src;
            repairLink.target = "_blank";
            repairLink.rel = "noopener";
            repairLink.setAttribute("aria-label", "Open proof of repair in a new tab");
            repairLink.appendChild(repairImg);

            repairBox.appendChild(title);
            repairBox.appendChild(repairLink);
            document.getElementById("modalReportRemarks").parentNode.appendChild(repairBox);
        }

        viewModal.classList.add("active");
        document.body.classList.add("modal-open");
        closeBtn1.focus();
    }

    document.getElementById("retryDashboard").addEventListener("click", refreshDashboardAndReports);
    refreshDashboardAndReports();
});
