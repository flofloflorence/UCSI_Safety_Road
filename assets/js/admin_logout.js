
// Admin Logout Confirmation Modal
document.addEventListener("DOMContentLoaded", function () {

    const openLogoutModal = document.getElementById("openLogoutModal");
    const closeLogoutModal = document.getElementById("closeLogoutModal");
    const logoutModal = document.getElementById("logoutModal");

    if (!openLogoutModal || !closeLogoutModal || !logoutModal) {
        return;
    }

    // Open logout confirmation modal
    openLogoutModal.addEventListener("click", function (event) {
        event.preventDefault();
        logoutModal.classList.add("active");
        closeLogoutModal.focus();
    });

    // Close logout confirmation modal
    function hideLogoutModal() {
        logoutModal.classList.remove("active");
        openLogoutModal.focus();
    }

    // Cancel logout
    closeLogoutModal.addEventListener("click", hideLogoutModal);

    // Close modal when clicking outside
    logoutModal.addEventListener("click", function (event) {
        if (event.target === logoutModal) {
            hideLogoutModal();
        }
    });

    // Close modal when pressing Escape
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" &&
            logoutModal.classList.contains("active")) {
            hideLogoutModal();
        }
    });

});
