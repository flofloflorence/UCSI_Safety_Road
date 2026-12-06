// Admin - Forum Moderation (admin/forum_moderation.html)
// Lists all forum comments and lets the admin delete inappropriate ones.

document.addEventListener("DOMContentLoaded", function () {

    const apiUrl = "../api/";
    const loginPage = "../login.html"; // where non-admins are sent

    const tableBody = document.getElementById("moderationBody");
    const statusText = document.getElementById("moderationStatus");
    const filterForm = document.getElementById("moderationFilters");
    const searchInput = document.getElementById("searchInput");
    const reportInput = document.getElementById("reportInput");
    const clearButton = document.getElementById("clearFilters");

    const messageModal = document.getElementById("messageModal");

    // Show a pop-up message
    function showMessage(message, title, success) {
        document.getElementById("messageTitle").textContent = title;
        document.getElementById("messageText").textContent = message;
        const icon = document.getElementById("messageIcon");
        icon.textContent = success ? "✓" : "!";
        icon.className = "upload-alert-icon " + (success ? "upload-alert-success" : "upload-alert-error");
        messageModal.classList.add("active");
    }

    document.getElementById("messageOk").addEventListener("click", function () {
        messageModal.classList.remove("active");
    });

    // Capitalise the status, e.g. "in progress" -> "In Progress"
    function statusLabel(status) {
        return status.replace(/\b\w/g, letter => letter.toUpperCase());
    }

    // Badge colours from user.css
    function statusClass(status) {
        if (status === "pending approval") return "status-badge status-pending";
        if (status === "assigned") return "status-badge status-assigned";
        if (status === "in progress") return "status-badge status-progress";
        if (status === "resolved") return "status-badge status-resolved";
        if (status === "invalid") return "status-badge status-invalid";
        return "status-badge";
    }

    // ---------- Load comments ----------

    async function loadComments() {
        statusText.textContent = "Loading comments...";

        // Build the search URL, e.g. admin_comments.php?search=hole&report_id=1001
        let url = apiUrl + "admin_comments.php?";
        const search = searchInput.value.trim();
        const reportId = reportInput.value.trim();
        if (search !== "") {
            url += "search=" + encodeURIComponent(search) + "&";
        }
        if (reportId !== "") {
            url += "report_id=" + encodeURIComponent(reportId);
        }

        try {
            const response = await fetch(url);

            // Not logged in as admin -> go back to the login page
            if (response.status === 401) {
                window.location.href = loginPage;
                return;
            }

            const data = await response.json();
            if (!data.success) {
                throw new Error(data.message);
            }

            document.body.classList.remove("auth-pending");
            showComments(data.comments);
        } catch (error) {
            document.body.classList.remove("auth-pending");
            statusText.textContent = "Could not load comments. " + error.message;
        }
    }

    function showComments(comments) {
        tableBody.innerHTML = "";

        if (comments.length === 0) {
            statusText.textContent = "No comments found.";
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 5;
            cell.className = "empty-state";
            cell.textContent = "No comments to show.";
            row.appendChild(cell);
            tableBody.appendChild(row);
            return;
        }

        statusText.textContent = "Showing " + comments.length + " comment(s), newest first.";

        comments.forEach(function (comment) {
            tableBody.appendChild(createRow(comment));
        });
    }

    function createRow(comment) {
        const row = document.createElement("tr");

        // Report: ID, category and status
        const reportCell = document.createElement("td");
        const reportId = document.createElement("strong");
        reportId.textContent = "#RPT-" + comment.report_id;
        const category = document.createElement("div");
        category.className = "moderation-small";
        category.textContent = comment.category;
        const status = document.createElement("span");
        status.className = statusClass(comment.status);
        status.textContent = statusLabel(comment.status);
        reportCell.append(reportId, category, status);

        // Comment text (textContent so any HTML in it is not run)
        const commentCell = document.createElement("td");
        commentCell.className = "moderation-comment";
        commentCell.textContent = comment.comment;

        // Author (only admins can see this)
        const authorCell = document.createElement("td");
        const name = document.createElement("div");
        name.textContent = comment.username;
        const email = document.createElement("div");
        email.className = "moderation-small";
        email.textContent = comment.email;
        authorCell.append(name, email);
        if (comment.is_reporter) {
            const tag = document.createElement("span");
            tag.className = "forum-own-tag";
            tag.textContent = "Reporter";
            authorCell.appendChild(tag);
        }

        // Date
        const dateCell = document.createElement("td");
        dateCell.className = "moderation-small";
        dateCell.textContent = comment.created_at;

        // Delete button
        const actionCell = document.createElement("td");
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "moderation-delete-btn";
        deleteBtn.innerHTML = '<i class="fa-regular fa-trash-can"></i> Delete';
        deleteBtn.addEventListener("click", function () {
            deleteComment(comment.id, row, deleteBtn);
        });
        actionCell.appendChild(deleteBtn);

        row.append(reportCell, commentCell, authorCell, dateCell, actionCell);
        return row;
    }

    // ---------- Delete ----------

    async function deleteComment(commentId, row, button) {
        if (!confirm("Delete this comment? This cannot be undone.")) {
            return;
        }

        button.disabled = true;
        const formData = new FormData();
        formData.append("comment_id", commentId);

        try {
            const response = await fetch(apiUrl + "admin_delete_comment.php", { method: "POST", body: formData });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.message);
            }

            row.remove();
            const left = tableBody.querySelectorAll("tr").length;
            if (left === 0) {
                showComments([]);
            } else {
                statusText.textContent = "Showing " + left + " comment(s), newest first.";
            }
            showMessage("The comment has been deleted.", "Comment deleted", true);
        } catch (error) {
            button.disabled = false;
            showMessage(error.message, "Could not delete comment", false);
        }
    }

    // ---------- Search and filter ----------

    filterForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const reportId = reportInput.value.trim();
        if (reportId !== "" && !/^\d+$/.test(reportId)) {
            showMessage("Report ID must be a number, e.g. 1001.", "Invalid report ID", false);
            return;
        }
        loadComments();
    });

    clearButton.addEventListener("click", function () {
        searchInput.value = "";
        reportInput.value = "";
        loadComments();
    });

    // ---------- Start ----------

    loadComments();
});