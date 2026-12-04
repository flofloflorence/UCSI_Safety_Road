// client-side form validation for login and registration forms

const VALIDATION_PATTERNS = {
    // 2-50 chars; words separated by one space; ' or / allowed between letters (O'Neil, a/l);
    // at most ONE hyphen per word ("Ali-Ahmad Ali" OK, "A-s-m Sami" / "Ali--Al Han" rejected)
    name: /^(?=.{2,50}$)[A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?(?: [A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?)*$/,
    // UCSI email only
    email: /^[A-Za-z0-9]+([._-][A-Za-z0-9]+)*@ucsiuniversity\.edu\.my$/i,
    // 8-64 chars; at least one uppercase, one lowercase, one number, one symbol; no spaces
    strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,64}$/,
    // for login only: any 1-64 non=space characters
    loginPassword: /^\S{1,64}$/
};
 
// clean spaces to one space only between name words
function normalizeName(value) {
    return value.trim().replace(/\s+/g, " ");
}

// Rules for each page: field id -> { test, message }
const VALIDATION_RULES = {
    // register page
    register: {
        username: {
            test: (value) => VALIDATION_PATTERNS.name.test(normalizeName(value)),
            message: "Name must be 2-50 characters using letters only, with ' or / between letters and at most one hyphen per word (e.g. Ali-Ahmad Ali, Raj a/l Kumar)."
        },
        email: {
            test: (value) => value.trim().length <= 255 && VALIDATION_PATTERNS.email.test(value.trim()),
            message: "Please use your UCSI email address (e.g. xxx@ucsiuniversity.edu.my)."
        },
        password: {
            test: (value) => VALIDATION_PATTERNS.strongPassword.test(value),
            message: "Password must be 8-64 characters with an uppercase letter, a lowercase letter, a number and a symbol (no spaces)."
        },
        confirm_password: {
            test: (value) => value !== "" && value === document.getElementById("password").value,
            message: "Passwords do not match."
        }
    },
    // login page
    login: {
        email: {
            test: (value) => VALIDATION_PATTERNS.email.test(value.trim()),
            message: "Please use your UCSI email address (e.g. xxx@ucsiuniversity.edu.my)."
        },
        password: {
            test: (value) => VALIDATION_PATTERNS.loginPassword.test(value),
            message: "Please enter your password (no spaces)."
        }
    }
};

function validateField(fieldId, rule, showMessage) {
    const input = document.getElementById(fieldId);
    const isValid = rule.test(input.value);

    if (showMessage) {
    const errorBox = document.getElementById(fieldId + "Error");

        if (isValid) {
            errorBox.textContent = "";
            input.setAttribute("aria-invalid", "false");
        } else {
            errorBox.textContent = rule.message;
            input.setAttribute("aria-invalid", "true");
        }

        input.classList.toggle("input-invalid", !isValid);
    }
    return isValid;
}

document.addEventListener("DOMContentLoaded", function () {
    const rules = VALIDATION_RULES[document.body.dataset.page];
    const form = document.querySelector("form");
    if (!rules || !form) {
        return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    const touched = {};   // fields the user has edited: only these show red text

    // Enable the submit button only when EVERY field is valid
    function updateSubmitButton() {
        const allValid = Object.keys(rules).every(function (fieldId) {
            return validateField(fieldId, rules[fieldId], false);
        });
        submitButton.disabled = !allValid;
        return allValid;
    }

    // Check a field the user has edited, then refresh the button
    function handleFieldEvent(fieldId) {
        touched[fieldId] = true;
        validateField(fieldId, rules[fieldId], true);

        // Changing the password must re-check "Confirm Password" too
        if (fieldId === "password" && rules.confirm_password && touched.confirm_password) {
            validateField("confirm_password", rules.confirm_password, true);
        }
        updateSubmitButton();
    }

    Object.keys(rules).forEach(function (fieldId) {
        const input = document.getElementById(fieldId);

        // 'change' = the user leaves an edited field: show (or clear) the red message
        input.addEventListener("change", function () {
            handleFieldEvent(fieldId);
        });

        // Enter key: show the message straight away without leaving the field
        input.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                handleFieldEvent(fieldId);
            }
        });

        // 'input' = every keystroke: NO new red text while typing, only
        //  - remove an old message as soon as the value becomes valid
        //  - keep the submit button enabled/disabled correctly
        input.addEventListener("input", function () {
            if (input.classList.contains("input-invalid") && rules[fieldId].test(input.value)) {
                validateField(fieldId, rules[fieldId], true);
            }
            updateSubmitButton();
        });
    });

    // Tidy the name field when the user leaves it, so they see the cleaned value
    const nameInput = document.getElementById("username");
    if (nameInput) {
        nameInput.addEventListener("blur", function () {
            nameInput.value = normalizeName(nameInput.value);
        });
    }

    // Start with the button disabled; re-check after browser autofill, which may fill
    // fields without firing events (Chrome only reveals autofilled values after a click/key)
    updateSubmitButton();
    window.addEventListener("load", updateSubmitButton);
    ["click", "keydown"].forEach(function (eventName) {
        document.addEventListener(eventName, function () {
            setTimeout(updateSubmitButton, 0);
        });
    });

    // Safety net on submit (e.g. the button was re-enabled with developer tools)
    form.addEventListener("submit", function (event) {
        if (nameInput) {
            nameInput.value = normalizeName(nameInput.value);  // send the cleaned name
        }

        let firstInvalid = null;
        Object.keys(rules).forEach(function (fieldId) {
            touched[fieldId] = true;
            if (!validateField(fieldId, rules[fieldId], true) && !firstInvalid) {
                firstInvalid = document.getElementById(fieldId);
            }
        });

        if (firstInvalid) {
            event.preventDefault();
            firstInvalid.focus();
            updateSubmitButton();
        }
    });
});