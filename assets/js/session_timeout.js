// Auto logout after 30 minutes without activity (loaded first on every logged-in page)
// The real check is on the server (includes/session_config.php). PHP can only run when the
// browser sends a request, so this timer sends the user to the login page when the time is up.

// must match SESSION_IDLE_LIMIT in includes/session_config.php (30 minutes, in milliseconds)
const IDLE_LIMIT_MS = 30 * 60 * 1000;

let idleTimer;

function restartIdleTimer() {
    clearTimeout(idleTimer);
    // +5 seconds so the server limit has surely passed when the login page checks the session
    idleTimer = setTimeout(function () {
        // login.html asks api/session.php, which logs the user out and shows the expiry message
        window.location.replace("../login.html");
    }, IDLE_LIMIT_MS + 5000);
}

// Every fetch() request also resets the 30 minutes on the server, so restart the timer too
const originalFetch = window.fetch;
window.fetch = function () {
    restartIdleTimer();
    return originalFetch.apply(this, arguments);
};

restartIdleTimer();   // start counting when the page opens