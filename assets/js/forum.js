// Community Forum - user_dashboard.html
// Shows active reports, lets users upvote, comment and delete their own comments.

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

    // ---------- Load posts ----------

    async function loadForumPosts() {
        statusText.hidden = false;
        statusText.textContent = "Loading community reports...";

        try {
            const data = await getData("get_forum_posts.php?sort=" + sort);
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
        const card = document.createElement("div");
        card.className = "forum-post";

        // Upvote button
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

        // Post content
        const content = document.createElement("div");
        content.className = "forum-post-content";

        const title = document.createElement("h3");
        title.textContent = post.category;

        const status = document.createElement("span");
        status.className = "forum-status";
        status.textContent = statusLabel(post.status);
        title.appendChild(status);

        if (post.is_mine) {
            const mine = document.createElement("span");
            mine.className = "forum-mine";
            mine.textContent = "Your report";
            title.appendChild(mine);
        }

        // textContent is used for user text so HTML inside it is not run (prevents XSS)
        const description = document.createElement("p");
        description.className = "forum-post-desc";
        description.textContent = post.description;

        const info = document.createElement("p");
        info.className = "forum-post-info";
        info.textContent = "Posted by Anonymous on " + post.created_at + " | " + post.comments + " comment(s)";

        const viewBtn = document.createElement("button");
        viewBtn.type = "button";
        viewBtn.className = "forum-view-btn";
        viewBtn.textContent = "View Details & Comments";
        viewBtn.addEventListener("click", function () {
            openModal(post);
        });

        content.append(title, description, info, viewBtn);
        card.append(upvoteBtn, content);

        // First photo as a small picture
        if (post.photos.length > 0) {
            const img = document.createElement("img");
            img.className = "forum-post-img";
            img.src = "../" + post.photos[0];
            img.alt = "Report photo";
            card.appendChild(img);
        }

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
            const data = await postData("toggle_upvote.php", { report_id: post.id });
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
        document.getElementById("forumModalStatus").textContent = statusLabel(post.status);
        document.getElementById("forumModalDate").textContent = post.created_at;
        document.getElementById("forumModalCategory").textContent = post.category;
        document.getElementById("forumModalDesc").textContent = post.description;
        document.getElementById("forumModalUpdated").textContent = post.updated_at || "No updates yet";
        document.getElementById("forumModalRemarks").textContent = post.admin_remarks || "No remarks yet.";
        updateModalStats();

        // Photos
        const photoBox = document.getElementById("forumModalPhotos");
        photoBox.innerHTML = "";
        post.photos.forEach(function (path) {
            const link = document.createElement("a");
            link.href = "../" + path;
            link.target = "_blank";
            const img = document.createElement("img");
            img.src = "../" + path;
            img.alt = "Report photo";
            link.appendChild(img);
            photoBox.appendChild(link);
        });

        commentInput.value = "";
        commentCounter.textContent = "0 / 500";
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
        commentList.innerHTML = "<li class='forum-no-comments'>Loading comments...</li>";

        try {
            const data = await getData("get_comments.php?report_id=" + currentPost.id);
            commentList.innerHTML = "";

            if (data.comments.length === 0) {
                commentList.innerHTML = "<li class='forum-no-comments'>No comments yet.</li>";
            }
            data.comments.forEach(function (comment) {
                commentList.appendChild(createComment(comment));
            });
        } catch (error) {
            commentList.innerHTML = "<li class='forum-no-comments'>Could not load comments.</li>";
        }
    }

    function createComment(comment) {
        const item = document.createElement("li");
        item.className = "forum-comment";

        const author = document.createElement("strong");
        author.textContent = comment.author;

        const date = document.createElement("small");
        date.textContent = " " + comment.created_at;

        const text = document.createElement("p");
        text.textContent = comment.comment;

        item.append(author, date);

        // Only your own comments have a delete button
        if (comment.is_mine) {
            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "forum-delete-btn";
            deleteBtn.textContent = "Delete";
            deleteBtn.addEventListener("click", function () {
                deleteComment(comment.id, item);
            });
            item.appendChild(deleteBtn);
        }

        item.appendChild(text);
        return item;
    }

    // Character counter
    commentInput.addEventListener("input", function () {
        commentCounter.textContent = commentInput.value.length + " / 500";
    });

    // Post a comment
    commentForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const text = commentInput.value.trim();
        if (text === "") {
            showMessage("Please write a comment first.", "Empty comment");
            return;
        }

        try {
            const data = await postData("add_comment.php", {
                report_id: currentPost.id,
                comment: text
            });

            const empty = commentList.querySelector(".forum-no-comments");
            if (empty) {
                empty.remove();
            }
            commentList.appendChild(createComment(data.comment));

            commentInput.value = "";
            commentCounter.textContent = "0 / 500";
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
            const data = await postData("delete_comment.php", { comment_id: commentId });
            item.remove();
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