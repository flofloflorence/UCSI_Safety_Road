// Admin logout confirmation
document.addEventListener("DOMContentLoaded", function () {
    const openLogoutModal = document.getElementById("openLogoutModal");
    const closeLogoutModal = document.getElementById("closeLogoutModal");
    const logoutModal = document.getElementById("logoutModal");

    if (!openLogoutModal || !closeLogoutModal || !logoutModal) {
        return;
    }

    // Open logout modal
    openLogoutModal.addEventListener("click", function (event) {
        event.preventDefault();
        logoutModal.classList.add("active");
        closeLogoutModal.focus();
    });

    // Hide logout modal
    function hideLogoutModal() {
        logoutModal.classList.remove("active");
        openLogoutModal.focus();
    }

    // Cancel logout
    closeLogoutModal.addEventListener("click", hideLogoutModal);

    // Close when clicking outside the modal
    logoutModal.addEventListener("click", function (event) {
        if (event.target === logoutModal) {
            hideLogoutModal();
        }
    });

    // Close using Escape key
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && logoutModal.classList.contains("active")) {
            hideLogoutModal();
        }
    });
});