// manage authentication in login and register pages

document.addEventListener("DOMContentLoaded", async function() {
    // DOMContentLoaded - event listener to ensure functions run after HTML doc finish loaded
    const page = document.body.dataset.page;
    const params = new URLSearchParams(window.location.search);

    const messages = {
        login: {
            error: {
                unauthorized: "Access denied. Please check your email and password.",
                missing: "Please enter your email and password.",
                invalid_email: "Please use your UCSI email address (e.g. xxx@ucsiuniversity.edu.my).",
                session_expired: "Your session expired after 30 minutes of inactivity. Please log in again."
            },
            status: {
                loggedout: "You have successfully signed out.",
                registered: "Account created successfully. Please log in."
            }
        },
        register: {
            error: {
                missing: "Please fill in all fields.",
                invalid_name: "Name must be 2-50 characters using letters only, with ' or / between letters and at most one hyphen per word (e.g. Ali-Ahmad Ali, Raj a/l Kumar).",
                invalid_email: "Please use your UCSI email address (e.g. xxx@ucsiuniversity.edu.my).",
                weak_password: "Password must be 8-64 characters with an uppercase letter, a lowercase letter, a number and a symbol (no spaces).",
                password_mismatch: "Passwords do not match.",
                exists: "This email is already registered. Please log in instead.",
                server: "Registration failed due to a system error. Please try again."
            },
            status: {}
        }
    };

    function showMessage(elementId, text) {
        const box = document.getElementById(elementId);
        if (box && text) {
            box.textContent = text;
            box.hidden = false;
        } 
    }

    // COOKIE CHECK: without cookies PHP cannot keep the user logged in (no PHPSESSID)
    if ((page === "login" || page === "register") && !navigator.cookieEnabled) {
        showMessage("error-message", "Cookies are disabled in your browser. Please enable cookies to log in.");
    }

    // failed login messages shown in an alert box (code sent back by api/auth_login.php)
    const loginAlerts = {
        email_not_registered: "The email is not registered yet. Please register an account first.",
        invalid_credentials: "Invalid email or password. Please try again."
    };
    const failedLogin = page === "login" && Boolean(loginAlerts[params.get("error")]);

    if (failedLogin) {
        // Failed login: alert box -> OK -> password cleared for another try
        // The email is not cleared, so a remembered email is filled in again below
        const alertText = loginAlerts[params.get("error")];
        window.history.replaceState(null, "", "login.html");   // a page refresh will not alert again
        window.alert(alertText);
        document.getElementById("password").value = "";
        document.getElementById("email").focus();

    } else if (messages[page]) {
        showMessage("error-message", messages[page].error[params.get("error")]);
        showMessage("success-message", messages[page].status[params.get("status")]);
    }

    // COOKIE: "Remember my email" - ask PHP for the saved email ($_COOKIE) and pre-fill it.
    // Also runs after a failed login, so the user only re-types the password.
    if (page === "login") {
        try {
            const response = await fetch("api/remember_email.php", { cache: "no-store" });
            const data = await response.json();
            const emailInput = document.getElementById("email");
            if (data.email && emailInput.value === "") {
                emailInput.value = data.email;
                document.getElementById("remember").checked = true;
                // let form_validation.js re-check the fields (enables the button when ready)
                emailInput.dispatchEvent(new Event("input"));
                document.getElementById("password").focus();
            }
        } catch (error) {
            console.error("Remembered email check failed:", error);
        }
    }

    // Session check: logged-in users skip the login/register pages
    let session = { loggedIn: false };
    try {
        const response = await fetch("api/session.php", { cache: "no-store" });
        session = await response.json();
    } catch (error) {
        console.error("Session check failed:", error);
    }

    // Logged out automatically after 30 minutes without activity
    if (!session.loggedIn && session.expired) {
        if (page === "index") {
            window.location.replace("login.html?error=session_expired");
            return;
        }
        showMessage("error-message", messages.login.error.session_expired);
    }

    if (session.loggedIn) {
        if (session.role === "admin") {
            window.location.replace("admin/dashboard.html");
        } else {
            window.location.replace("user/dashboard.html");
        }
    } else if (page === "index") {
        window.location.replace("login.html");
    }
});