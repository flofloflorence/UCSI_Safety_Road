// UCSI Road Safety - Admin Dashboard

document.addEventListener("DOMContentLoaded", function () {

    const tableBody = document.getElementById("reportTableBody");
    const statusFilter = document.getElementById("statusFilter");
    const message = document.getElementById("dashboardMessage");
    const refreshButton = document.getElementById("refreshButton");

    let reports = [];

    const activeStatuses = [
        "pending approval",
        "assigned",
        "in progress"
    ];

    // Existing CSS classes for report statuses
    const statusClasses = {
        "pending approval": "status-pending",
        "assigned": "status-assigned",
        "in progress": "status-progress",
        "resolved": "status-resolved",
        "invalid": "status-invalid"
    };

    // Display readable status labels
    function formatStatus(status) {
        return status.replace(/\b\w/g,
            letter => letter.toUpperCase()
        );
    }

    // Create a safe table cell to prevent XSS
    function createCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "-";
        row.appendChild(cell);

        return cell;
    }

    // Update the dashboard statistics
    function updateStatistics(counts) {

        document.getElementById("pendingCount")
            .textContent = counts.pending;

        document.getElementById("assignedCount")
            .textContent = counts.assigned;

        document.getElementById("progressCount")
            .textContent = counts.progress;

        document.getElementById("resolvedCount")
            .textContent = counts.resolved;

        document.getElementById("invalidCount")
            .textContent = counts.invalid;
    }

    // Display reports according to selected status
    function displayReports() {

        const selectedStatus = statusFilter.value;

        let filteredReports = reports;

        if (selectedStatus === "active") {

            filteredReports = reports.filter(report =>
                activeStatuses.includes(report.status)
            );

        } else if (selectedStatus !== "all") {

            filteredReports = reports.filter(report =>
                report.status === selectedStatus
            );
        }

        document.getElementById("tableTitle").textContent =
            selectedStatus === "active"
                ? "Active Tasks"
                : "Report Status";

        tableBody.replaceChildren();

        // Display empty state
        if (filteredReports.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 7;
            cell.textContent = "No reports available.";
            cell.className = "empty-state";

            row.appendChild(cell);
            tableBody.appendChild(row);

            message.textContent = "";
            message.hidden = true;
            return;
        }

        // Display report rows
        filteredReports.forEach(report => {

            const row = document.createElement("tr");

            createCell(row, "#" + report.id);
            createCell(row, report.username);
            createCell(row, report.category);
            createCell(row, report.description || "-");
            createCell(row, report.created_at);

            // Create status badge
            const statusCell = document.createElement("td");
            const badge = document.createElement("span");

            badge.className = "status-badge " +
                (statusClasses[report.status] || "");

            badge.textContent = formatStatus(report.status);

            statusCell.appendChild(badge);
            row.appendChild(statusCell);

            // View report details button
            const actionCell = document.createElement("td");

            const viewButton = document.createElement("button");

            viewButton.type = "button";
            viewButton.className = "view-report-btn";
            viewButton.textContent = "View Details";

            viewButton.addEventListener("click", function () {
                openReportDetails(report);
            });

            actionCell.appendChild(viewButton);
            row.appendChild(actionCell);

            tableBody.appendChild(row);
        });

        message.textContent = "";
        message.hidden = true;
    }

    // Retrieve dashboard data from PHP API
    async function loadDashboard() {

        message.hidden = false;
        message.textContent = "Loading reports...";
        refreshButton.disabled = true;

        try {

            const response = await fetch(
                "../api/admin_dashboard_data.php",
                { cache: "no-store" }
            );

            // Redirect unauthorized users
            if (response.status === 401 ||
                response.status === 403) {

                window.location.href = "../login.html";
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to load dashboard.");
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.message);
            }

            // Display administrator username
            document.getElementById("adminName")
                .textContent = data.username;

            reports = data.reports;

            updateStatistics(data.counts);
            displayReports();

            // Show page after admin authentication
            document.body.classList.remove("auth-pending");

        } catch (error) {

            document.body.classList.remove("auth-pending");

            message.textContent = error.message;
            tableBody.replaceChildren();

            console.error(error);

        } finally {

            refreshButton.disabled = false;
        }
    }

    // Filter reports when status changes
    statusFilter.addEventListener("change", displayReports);

    // Reload dashboard data
    refreshButton.addEventListener("click", loadDashboard);

    // Dashboard: active tasks only, no filter.
    // Report Status page (dashboard.html?view=all): all reports, with the status filter.
    const params = new URLSearchParams(window.location.search);

    if (params.get("view") === "all") {

        statusFilter.value = "all";
        document.getElementById("statusFilterBox").hidden = false;

        document.getElementById("dashboardNav")
            .classList.remove("active");

        document.getElementById("reportStatusNav")
            .classList.add("active");
    }


    // ==========================================================
    // ADMIN REPORT DETAILS AND CONTRACTOR ASSIGNMENT
    // ==========================================================

    const detailsDialog =
        document.getElementById("reportDetailsDialog");

    const assignForm =
        document.getElementById("assignForm");

    const contractorOptions =
        document.getElementById("contractorOptions");

    const assignmentMessage =
        document.getElementById("assignmentMessage");

    const assignButton =
        document.getElementById("assignButton");

    const closeDetailsButton =
        document.getElementById("closeDetailsButton");

    let selectedReport = null;
    let csrfToken = "";
    let detailsRequest = 0;
    let assigning = false;

    // Close report details
    closeDetailsButton.addEventListener("click", function () {
        if (!assigning) {
            detailsDialog.close();
        }
    });

    detailsDialog.addEventListener("cancel", function (event) {
        if (assigning) {
            event.preventDefault();
        }
    });

    // Safely set report information
    function setDetail(id, value) {
        document.getElementById(id).textContent =
            value || "-";
    }

    // Retrieve JSON responses
    async function readAdminResponse(response) {

        if (response.status === 401) {

            window.location.href = "../login.html";

            throw new Error("Please log in again.");
        }

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Request failed."
            );
        }

        return data;
    }

    // Open report details
    async function openReportDetails(report) {

        const requestId = ++detailsRequest;

        selectedReport = report;
        csrfToken = "";

        assignForm.reset();

        resetStatusActions();

        assignButton.disabled = true;

        document.getElementById("assignmentFields")
            .hidden = true;

        assignmentMessage.textContent =
            "Loading contractors...";

        contractorOptions.replaceChildren();

        setDetail(
            "detailReportId",
            "Report Details #RPT-" + report.id
        );

        setDetail("detailUsername", report.username);
        setDetail("detailCategory", report.category);
        setDetail("detailDate", report.created_at);

        setDetail(
            "detailStatus",
            formatStatus(report.status)
        );

        setDetail(
            "detailDescription",
            report.description
        );

        setDetail(
            "detailHistory",
            report.admin_remarks || "No admin actions recorded."
        );

        // Display report coordinates
        const latitude = report.latitude;
        const longitude = report.longitude;

        setDetail(
            "detailLocation",
            latitude + ", " + longitude
        );

        // Google Maps link
        const mapLink =
            document.getElementById("detailMapLink");

        mapLink.href =
            "https://www.google.com/maps?q=" +
            encodeURIComponent(latitude + "," + longitude);

        // Display uploaded report photos
        const photosContainer =
            document.getElementById("detailPhotos");

        photosContainer.replaceChildren();

        const photoPaths = (report.photo_path || "")
            .split(",")
            .map(path => path.trim())
            .filter(path =>
                /^assets\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|gif|webp)$/i
                    .test(path)
            );

        if (photoPaths.length === 0) {

            photosContainer.textContent =
                "No photo evidence available.";

        } else {

            photoPaths.forEach(function (path, index) {

                const image = document.createElement("img");

                image.src = "../" + path;
                image.alt = "Report evidence " + (index + 1);

                const link = document.createElement("a");

                link.href = "../" + path;
                link.target = "_blank";
                link.rel = "noopener noreferrer";

                link.appendChild(image);

                photosContainer.appendChild(link);
            });
        }

        detailsDialog.showModal();

        // Retrieve contractors from PHP
        try {

            const response = await fetch(
                "../api/admin_assign.php?report_id=" +
                encodeURIComponent(report.id),
                { cache: "no-store" }
            );

            const data = await readAdminResponse(response);

            // Ignore outdated dialog requests
            if (requestId !== detailsRequest ||
                !detailsDialog.open) {
                return;
            }

            csrfToken = data.csrf_token;

            configureStatusActions(data.status, report);

            const canAssign =
                data.status === "pending approval";

            setDetail(
                "detailStatus",
                formatStatus(data.status)
            );

            document.getElementById("assignmentFields")
                .hidden = !canAssign;

            document.getElementById("contractorInstruction")
                .textContent = canAssign
                    ? "Select one or more contractors."
                    : "Currently assigned contractors.";

            // Create contractor checkboxes
            const visibleCompanies = data.companies.filter(
                company => canAssign ||
                    Number(company.is_assigned) === 1
            );

            visibleCompanies.forEach(function (company) {

                const label = document.createElement("label");

                label.className = "contractor-option";

                const checkbox =
                    document.createElement("input");

                checkbox.type = "checkbox";
                checkbox.name = "company_ids";
                checkbox.value = company.id;

                checkbox.checked =
                    Number(company.is_assigned) === 1;

                checkbox.disabled = !canAssign;

                const companyName =
                    document.createElement("span");

                companyName.textContent =
                    company.company_name;

                label.appendChild(checkbox);
                label.appendChild(companyName);

                contractorOptions.appendChild(label);
            });

            if (visibleCompanies.length === 0) {
                contractorOptions.textContent =
                    "No contractors available.";
            }

            assignButton.disabled =
                !canAssign || visibleCompanies.length === 0;

            assignmentMessage.textContent = "";

        } catch (error) {

            if (requestId === detailsRequest) {
                assignmentMessage.textContent = error.message;
            }

            console.error(error);
        }
    }

    // Assign selected contractors
    assignForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (assigning || !selectedReport || !csrfToken) {
            return;
        }

        const selectedCompanies = Array.from(
            contractorOptions.querySelectorAll(
                "input[name='company_ids']:checked:not(:disabled)"
            )
        ).map(checkbox => Number(checkbox.value));

        const remarks = document.getElementById(
            "assignmentRemarks"
        ).value.trim();

        // Client-side validation
        if (selectedCompanies.length === 0) {

            assignmentMessage.textContent =
                "Please select at least one contractor.";

            return;
        }

        if (remarks.length === 0) {

            assignmentMessage.textContent =
                "Please enter admin remarks.";

            return;
        }

        const confirmed = window.confirm(
            "Assign this report to the selected contractors?"
        );

        if (!confirmed) return;

        assigning = true;
        assignButton.disabled = true;
        closeDetailsButton.disabled = true;

        assignmentMessage.textContent =
            "Assigning contractors...";

        try {

            const response = await fetch(
                "../api/admin_assign.php",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        report_id: selectedReport.id,
                        company_ids: selectedCompanies,
                        remarks: remarks,
                        csrf_token: csrfToken
                    })
                }
            );

            const data = await readAdminResponse(response);

            alert(data.message);

            detailsDialog.close();

            // Reload reports and dashboard statistics
            await loadDashboard();

        } catch (error) {

            assignmentMessage.textContent = error.message;

            console.error(error);

        } finally {

            assigning = false;
            assignButton.disabled = false;
            closeDetailsButton.disabled = false;
        }
    });


    // ==========================================================
    // REPORT STATUS MANAGEMENT
    // ==========================================================

    const statusActionSection =
        document.getElementById("statusActionSection");

    const statusActionForm =
        document.getElementById("statusActionForm");

    const statusActionButton =
        document.getElementById("statusActionButton");

    const statusRemarks =
        document.getElementById("statusRemarks");

    const repairPhoto =
        document.getElementById("repairPhoto");

    const repairPhotoField =
        document.getElementById("repairPhotoField");

    const repairPhotoPreview =
        document.getElementById("repairPhotoPreview");

    const completedRepairSection =
        document.getElementById("completedRepairSection");

    let currentStatusAction = "";
    let repairPreviewUrl = null;

    // Reset status action form
    function resetStatusActions() {

        statusActionForm.reset();

        currentStatusAction = "";

        statusActionSection.hidden = true;
        repairPhotoField.hidden = true;
        completedRepairSection.hidden = true;

        repairPhoto.required = false;

        repairPhotoPreview.hidden = true;
        repairPhotoPreview.removeAttribute("src");

        if (repairPreviewUrl) {

            URL.revokeObjectURL(repairPreviewUrl);

            repairPreviewUrl = null;
        }

        statusActionButton.disabled = false;
    }

    // Configure available action based on status
    function configureStatusActions(status, report) {

        resetStatusActions();

        const remarksLabel =
            document.getElementById("statusRemarksLabel");

        statusActionButton.className = "submit-btn";

        // Assigned -> In Progress
        if (status === "assigned") {

            currentStatusAction = "progress";

            statusActionSection.hidden = false;

            remarksLabel.textContent = "Repair Progress Remarks";

            statusRemarks.placeholder =
                "Enter repair commencement details...";

            statusActionButton.textContent =
                "Mark as In Progress";

            statusActionButton.classList.add(
                "action-progress"
            );
        }

        // In Progress -> Resolved
        else if (status === "in progress") {

            currentStatusAction = "resolve";

            statusActionSection.hidden = false;

            repairPhotoField.hidden = false;
            repairPhoto.required = true;

            remarksLabel.textContent =
                "Repair Completion Remarks";

            statusRemarks.placeholder =
                "Describe the completed repair...";

            statusActionButton.textContent =
                "Resolve Report";

            statusActionButton.classList.add(
                "action-resolve"
            );
        }

        // Pending Approval -> Invalid
        else if (status === "pending approval") {

            currentStatusAction = "reject";

            statusActionSection.hidden = false;

            remarksLabel.textContent = "Rejection Reason";

            statusRemarks.placeholder =
                "Explain why this report is invalid...";

            statusActionButton.textContent =
                "Reject Report";

            statusActionButton.classList.add(
                "action-reject"
            );
        }

        // Display completed repair evidence
        else if (status === "resolved") {

            const photoPath = report.after_photo_path || "";

            const validPhoto =
                /^assets\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i
                    .test(photoPath);

            const completedPhoto =
                document.getElementById("completedRepairPhoto");

            completedRepairSection.hidden = false;

            completedPhoto.hidden = !validPhoto;

            if (validPhoto) {
                completedPhoto.src = "../" + photoPath;
            } else {
                completedPhoto.removeAttribute("src");
            }

            document.getElementById("completedRepairRemarks")
                .textContent =
                report.resolution_remarks ||
                "No completion remarks available.";

            document.getElementById("completedRepairDate")
                .textContent =
                "Resolved at: " +
                (report.resolved_at || "-");
        }
    }

    // Preview repair photo before upload
    repairPhoto.addEventListener("change", function () {

        if (repairPreviewUrl) {

            URL.revokeObjectURL(repairPreviewUrl);

            repairPreviewUrl = null;
        }

        repairPhotoPreview.hidden = true;
        repairPhotoPreview.removeAttribute("src");

        const file = repairPhoto.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {

            assignmentMessage.textContent =
                "Only JPG, PNG and WebP images are allowed.";

            repairPhoto.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {

            assignmentMessage.textContent =
                "Photo must be 5 MB or smaller.";

            repairPhoto.value = "";
            return;
        }

        repairPreviewUrl = URL.createObjectURL(file);

        repairPhotoPreview.src = repairPreviewUrl;
        repairPhotoPreview.hidden = false;

        assignmentMessage.textContent = "";
    });

    // Submit report status update
    statusActionForm.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();

            if (
                assigning ||
                !selectedReport ||
                !currentStatusAction ||
                !csrfToken
            ) {
                return;
            }

            const remarks = statusRemarks.value.trim();

            if (!remarks) {

                assignmentMessage.textContent =
                    "Please enter admin remarks.";

                return;
            }

            // Validate required repair photo
            if (
                currentStatusAction === "resolve" &&
                !repairPhoto.files[0]
            ) {

                assignmentMessage.textContent =
                    "Please upload a repair completion photo.";

                return;
            }

            const confirmationMessages = {

                progress:
                    "Mark this report as In Progress?",

                resolve:
                    "Confirm that this repair is completed?",

                reject:
                    "Are you sure you want to reject this report?"
            };

            const confirmed = window.confirm(
                confirmationMessages[currentStatusAction]
            );

            if (!confirmed) return;

            // Create multipart form data
            const formData = new FormData();

            formData.append(
                "report_id",
                selectedReport.id
            );

            formData.append(
                "action",
                currentStatusAction
            );

            formData.append(
                "remarks",
                remarks
            );

            formData.append(
                "csrf_token",
                csrfToken
            );

            if (currentStatusAction === "resolve") {

                formData.append(
                    "repair_photo",
                    repairPhoto.files[0]
                );
            }

            assigning = true;

            statusActionButton.disabled = true;
            assignButton.disabled = true;
            closeDetailsButton.disabled = true;

            assignmentMessage.textContent =
                "Updating report status...";

            try {

                const response = await fetch(
                    "../api/admin_update_status.php",
                    {
                        method: "POST",
                        body: formData
                    }
                );

                const data =
                    await readAdminResponse(response);

                alert(data.message);

                detailsDialog.close();

                // Refresh dashboard and statistics
                await loadDashboard();

            } catch (error) {

                assignmentMessage.textContent =
                    error.message;

                console.error(error);

            } finally {

                assigning = false;

                statusActionButton.disabled = false;
                assignButton.disabled = false;
                closeDetailsButton.disabled = false;
            }
        }
    );


    // Load dashboard when page opens
    loadDashboard();
});