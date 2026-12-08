// Community Forum - user/dashboard.html
// Shows active reports, lets users upvote, comment and delete their own comments.
// The class names match assets/css/forum.css.

document.addEventListener("DOMContentLoaded", function () {

    const apiUrl = "../api/";

    const postList = document.getElementById("forumPostList");
    const statusText = document.getElementById("forumStatusText");
    const emptyState = document.getElementById("forumEmptyState");
    const sortButtons = document.querySelectorAll(".forum-sort-btn");

    const modal = document.getElementById("forumPostModal");
    const commentList = document.getElementById("forumCommentList");
    const commentForm = document.getElementById("forumCommentForm");
    const commentInput = document.getElementById("forumCommentInput");
    const commentCounter = document.getElementById("forumCommentCounter");

    let posts = [];
    let sort = "newest";
    let currentPost = null;

    // Show a message using the alert box from user_dashboard.js
    function showMessage(message, title) {
        if (window.showUploadAlert) {
            window.showUploadAlert(message, title);
        } else {
            alert(message);
        }
    }

    // Get JSON from an API. Throws an error with the server message if it fails.
    async function getData(url, options) {
        const response = await fetch(apiUrl + url, options);
        const data = await response.json();
        if (!data.success) {
            throw new Error(data.message);
        }
        return data;
    }

    // Send a POST request with form data
    function postData(url, values) {
        const formData = new FormData();
        for (const key in values) {
            formData.append(key, values[key]);
        }
        return getData(url, { method: "POST", body: formData });
    }

    // Capitalise the status, e.g. "in progress" -> "In Progress"
    function statusLabel(status) {
        return status.replace(/\b\w/g, letter => letter.toUpperCase());
    }

    // Badge colours from user.css (status-pending, status-assigned, status-progress)
    function statusClass(status) {
        if (status === "pending approval") return "status-badge status-pending";
        if (status === "assigned") return "status-badge status-assigned";
        if (status === "in progress") return "status-badge status-progress";
        return "status-badge";
    }

    // ---------- Load posts ----------

    async function loadForumPosts() {
        statusText.hidden = false;
        statusText.textContent = "Loading community reports...";

        try {
            const data = await getData("forum_get_posts.php?sort=" + sort);
            posts = data.posts;
            showPosts();
        } catch (error) {
            statusText.textContent = "Could not load the forum. " + error.message;
        }
    }

    // user_dashboard.js calls this after a new report is submitted
    window.loadForumPosts = loadForumPosts;

    function showPosts() {
        postList.innerHTML = "";

        if (posts.length === 0) {
            statusText.hidden = true;
            emptyState.hidden = false;
            return;
        }

        emptyState.hidden = true;
        statusText.textContent = "Showing " + posts.length + " active report(s)";

        posts.forEach(function (post) {
            postList.appendChild(createPostCard(post));
        });
    }

    function createPostCard(post) {
        const card = document.createElement("article");
        card.className = "forum-card";

        // First photo at the top of the card
        if (post.photos.length > 0) {
            const img = document.createElement("img");
            img.className = "forum-card-photo";
            img.src = "../" + post.photos[0];
            img.alt = "Report photo";
            card.appendChild(img);
        }

        const body = document.createElement("div");
        body.className = "forum-card-body";

        // Header: category + status badge
        const header = document.createElement("div");
        header.className = "forum-card-header";

        const category = document.createElement("span");
        category.className = "forum-card-category";
        category.textContent = post.category;

        const status = document.createElement("span");
        status.className = statusClass(post.status);
        status.textContent = statusLabel(post.status);

        header.append(category, status);

        // Meta: who and when (+ "Your report" tag)
        const meta = document.createElement("div");
        meta.className = "forum-card-meta";
        meta.textContent = "Posted by Anonymous · " + post.created_at;

        if (post.is_mine) {
            const mine = document.createElement("span");
            mine.className = "forum-own-tag";
            mine.textContent = "Your report";
            meta.appendChild(mine);
        }

        // textContent is used for user text so HTML inside it is not run (prevents XSS)
        const description = document.createElement("p");
        description.className = "forum-card-desc";
        description.textContent = post.description;

        // Footer: upvote, comments and view buttons
        const footer = document.createElement("div");
        footer.className = "forum-card-footer";

        const upvoteBtn = document.createElement("button");
        upvoteBtn.type = "button";
        upvoteBtn.className = "forum-upvote-btn";
        upvoteBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i> <span></span>';
        upvoteBtn.querySelector("span").textContent = post.upvotes;
        if (post.has_upvoted) {
            upvoteBtn.classList.add("upvoted");
        }
        if (post.is_mine) {
            upvoteBtn.disabled = true;
            upvoteBtn.title = "You cannot upvote your own report";
        }
        upvoteBtn.addEventListener("click", function () {
            toggleUpvote(post, upvoteBtn);
        });

        const commentsBtn = document.createElement("button");
        commentsBtn.type = "button";
        commentsBtn.className = "forum-comments-btn";
        commentsBtn.innerHTML = '<i class="fa-regular fa-comment"></i> <span></span>';
        commentsBtn.querySelector("span").textContent = post.comments;
        commentsBtn.addEventListener("click", function () {
            openModal(post);
        });

        const viewBtn = document.createElement("button");
        viewBtn.type = "button";
        viewBtn.className = "view-report-btn forum-view-btn";
        viewBtn.textContent = "View Details";
        viewBtn.addEventListener("click", function () {
            openModal(post);
        });

        footer.append(upvoteBtn, commentsBtn, viewBtn);

        body.append(header, meta, description, footer);
        card.appendChild(body);
        return card;
    }

    // ---------- Sort buttons ----------

    sortButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            sortButtons.forEach(b => b.classList.remove("active"));
            button.classList.add("active");
            sort = button.dataset.sort;
            loadForumPosts();
        });
    });

    // ---------- Upvote ----------

    async function toggleUpvote(post, button) {
        try {
            const data = await postData("forum_toggle_upvote.php", { report_id: post.id });
            post.upvotes = data.upvotes;
            post.has_upvoted = data.upvoted;
            button.querySelector("span").textContent = data.upvotes;
            button.classList.toggle("upvoted", data.upvoted);
        } catch (error) {
            showMessage(error.message, "Upvote failed");
        }
    }

    // ---------- Post details modal ----------

    function openModal(post) {
        currentPost = post;

        document.getElementById("forumModalTitle").textContent = "Report #RPT-" + post.id;
        const modalStatus = document.getElementById("forumModalStatus");
        modalStatus.textContent = statusLabel(post.status);
        modalStatus.className = statusClass(post.status);
        document.getElementById("forumModalDate").textContent = post.created_at;
        document.getElementById("forumModalCategory").textContent = post.category;
        document.getElementById("forumModalDesc").textContent = post.description;
        document.getElementById("forumModalUpdated").textContent = post.updated_at || "No updates yet";
        document.getElementById("forumModalRemarks").textContent = post.admin_remarks || "No remarks yet.";
        updateModalStats();

        // Photos (photo classes come from user.css)
        const photoBox = document.getElementById("forumModalPhotos");
        photoBox.innerHTML = "";
        if (post.photos.length === 0) {
            photoBox.innerHTML = "<span class='modal-empty-photo-text'>No photo evidence uploaded.</span>";
        }
        post.photos.forEach(function (path) {
            const link = document.createElement("a");
            link.href = "../" + path;
            link.target = "_blank";
            const img = document.createElement("img");
            img.src = "../" + path;
            img.alt = "Report photo";
            img.className = "modal-report-photo " +
                (post.photos.length === 1 ? "modal-report-photo-single" : "modal-report-photo-multiple");
            link.appendChild(img);
            photoBox.appendChild(link);
        });

        commentInput.value = "";
        updateCounter();
        loadComments();

        modal.classList.add("active");
        document.body.classList.add("modal-open");
    }

    function closeModal() {
        modal.classList.remove("active");
        document.body.classList.remove("modal-open");
        currentPost = null;
    }

    function updateModalStats() {
        document.getElementById("forumModalStats").textContent =
            currentPost.upvotes + " upvote(s) · " + currentPost.comments + " comment(s)";
    }

    modal.querySelectorAll("[data-forum-close]").forEach(function (button) {
        button.addEventListener("click", closeModal);
    });

    // Click outside the box to close
    modal.addEventListener("click", function (event) {
        if (event.target === modal) {
            closeModal();
        }
    });
  
    // ---------- Comments ----------

    async function loadComments() {
        commentList.innerHTML = "<li class='forum-comment-empty'>Loading comments...</li>";

        try {
            const data = await getData("forum_get_comments.php?report_id=" + currentPost.id);
            commentList.innerHTML = "";

            if (data.comments.length === 0) {
                commentList.innerHTML = "<li class='forum-comment-empty'>No comments yet.</li>";
            }
            data.comments.forEach(function (comment) {
                commentList.appendChild(createComment(comment));
            });
        } catch (error) {
            commentList.innerHTML = "<li class='forum-comment-empty'>Could not load comments.</li>";
        }
    }

    function createComment(comment) {
        const item = document.createElement("li");
        item.className = "forum-comment";
        if (comment.is_mine) {
            item.classList.add("mine");
        }

        // Head: author, date and (for your own comments) a delete button
        const head = document.createElement("div");
        head.className = "forum-comment-head";

        const author = document.createElement("strong");
        author.textContent = comment.author;

        const date = document.createElement("span");
        date.className = "forum-comment-date";
        date.textContent = comment.created_at;

        head.append(author, date);

        if (comment.is_mine) {
            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "forum-comment-delete";
            deleteBtn.textContent = "Delete";
            deleteBtn.addEventListener("click", function () {
                deleteComment(comment.id, item);
            });
            head.appendChild(deleteBtn);
        }

        const text = document.createElement("p");
        text.className = "forum-comment-text";
        text.textContent = comment.comment;

        item.append(head, text);
        return item;
    }

    // Character counter (turns red at the 500 limit)
    function updateCounter() {
        const length = commentInput.value.length;
        commentCounter.textContent = length + " / 500";
        commentCounter.classList.toggle("limit-reached", length >= 500);
    }

    commentInput.addEventListener("input", updateCounter);

    // Post a comment
    commentForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const text = commentInput.value.trim();
        if (text === "") {
            showMessage("Please write a comment first.", "Empty comment");
            return;
        }

        try {
            const data = await postData("forum_add_comment.php", {
                report_id: currentPost.id,
                comment: text
            });

            const empty = commentList.querySelector(".forum-comment-empty");
            if (empty) {
                empty.remove();
            }
            commentList.appendChild(createComment(data.comment));

            commentInput.value = "";
            updateCounter();
            currentPost.comments = data.comments;
            updateModalStats();
            showPosts();
        } catch (error) {
            showMessage(error.message, "Could not post comment");
        }
    });

    // Delete your own comment
    async function deleteComment(commentId, item) {
        if (!confirm("Delete this comment?")) {
            return;
        }

        try {
            const data = await postData("forum_delete_comment.php", { comment_id: commentId });
            item.remove();
            if (!commentList.querySelector(".forum-comment")) {
                commentList.innerHTML = "<li class='forum-comment-empty'>No comments yet.</li>";
            }
            currentPost.comments = data.comments;
            updateModalStats();
            showPosts();
        } catch (error) {
            showMessage(error.message, "Could not delete comment");
        }
    }

    // ---------- Start ----------

    loadForumPosts();

    // Reload the posts every time the forum tab is opened
    const forumLink = document.querySelector('.sidebar-link[data-tab="forumTab"]');
    if (forumLink) {
        forumLink.addEventListener("click", loadForumPosts);
    }
});