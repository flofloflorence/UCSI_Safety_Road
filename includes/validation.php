<?php

// server-side validation to ensure input from login and register forms meet requirements and patterns

/**
 * Full name (checked AFTER normalizeName() has cleaned the spaces):
 *  - 2-50 characters in total            -> (?=.{2,50}$)
 *  - words separated by ONE space         -> ( ...)*
 *  - each word: letters, with ' or / allowed BETWEEN letters  (O'Neil, a/l)
 *  - at most ONE hyphen per word          -> (-...)?   e.g. "Ali-Ahmad Ali" OK,
 *                                            "A-s-m Sami" and "Ali--Al Han" rejected
 */
const REGEX_FULL_NAME = "/^(?=.{2,50}$)[A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?(?: [A-Za-z]+(?:['\/][A-Za-z]+)*(?:-[A-Za-z]+(?:['\/][A-Za-z]+)*)?)*$/D";

const REGEX_EMAIL = '/^[A-Za-z0-9]+([._-][A-Za-z0-9]+)*@ucsiuniversity\.edu\.my$/Di';

/** Password (registration): 8-64 chars with at least one lowercase, uppercase, digit and symbol; no spaces. */
const REGEX_STRONG_PASSWORD = '/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,64}$/D';

/** Password (login): any 1-64 non-space characters (existing accounts may pre-date the strong rule). */
const REGEX_LOGIN_PASSWORD = '/^\S{1,64}$/D';

function normalizeName(string $name): string {
    return preg_replace('/\s+/', ' ', trim($name));
}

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
