<?php
// server-side validation to ensure input from login and register forms meet requirements and patterns

const REGEX_FULL_NAME = "/^(?=.{2,50}$)[A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?(?: [A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?)*$/D";

const REGEX_EMAIL = '/^[A-Za-z0-9]+([._-][A-Za-z0-9]+)*@ucsiuniversity\.edu\.my$/Di';

// password rule for setting a new pass during registration (need strong password)
const REGEX_STRONG_PASSWORD = '/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,64}$/D';

// to confirm that login password must not have space and must be more than 1 characters
const REGEX_LOGIN_PASSWORD = '/^\S{1,64}$/D';

function normalizeName(string $name): string {
    return preg_replace('/\s+/', ' ', trim($name));
}

// input validation in registration
function validateRegistration(string $username, string $email, string $password, string $confirmPassword): ?string
{
    if ($username === '' || $email === '' || $password === '' || $confirmPassword === '') {
        return 'missing';
    }
    if (!preg_match(REGEX_FULL_NAME, $username)) {
        return 'invalid_name';
    }
    if (strlen($email) > 255 || !preg_match(REGEX_EMAIL, $email)) {
        return 'invalid_email';
    }
    if (!preg_match(REGEX_STRONG_PASSWORD, $password)) {
        return 'weak_password';
    }
    if ($password !== $confirmPassword) {
        return 'password_mismatch';
    }
    return null;
}

// input validation in login
function validateLogin(string $email, string $password): ?string
{
    if ($email === '' || $password === '') {
        return 'missing';
    }
    if (!preg_match(REGEX_EMAIL, $email)) {
        return 'invalid_email';
    }
    if (!preg_match(REGEX_LOGIN_PASSWORD, $password)) {
        return 'invalid_credentials';
    }
    return null;
}
