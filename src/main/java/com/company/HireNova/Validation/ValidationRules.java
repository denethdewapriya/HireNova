package com.company.HireNova.Validation;


public final class ValidationRules {

    private ValidationRules() { }

    // Names: 2-50 letters; spaces, dots, apostrophes and hyphens allowed (e.g. "D'Silva", "Jean-Paul"). */
    public static final String NAME = "^[A-Za-z][A-Za-z .'-]{1,49}$";
    public static final String NAME_MSG = "must be 2-50 letters (spaces, . ' - allowed)";

    // Sri Lankan mobile: 07XXXXXXXX or +947XXXXXXXX (spaces or dashes allowed). */
    public static final String PHONE = "^(\\+94|0)?\\s?7\\d([\\s-]?\\d){7}$";
    public static final String PHONE_OPTIONAL = "^$|" + PHONE;
    public static final String PHONE_MSG = "Enter a valid Sri Lankan mobile number (e.g. 0771234567 or +94771234567)";

    // Password: 8-64 characters, at least one letter and one number. */
    public static final String PASSWORD = "^(?=.*[A-Za-z])(?=.*\\d).{8,64}$";
    public static final String PASSWORD_MSG = "Password must be 8-64 characters and include at least one letter and one number";

    // NIC: old format 123456789V / 123456789X, or new 12-digit format. */
    public static final String NIC = "^(\\d{9}[VvXx]|\\d{12})$";
    public static final String NIC_MSG = "Enter a valid NIC (e.g. 200012345678 or 991234567V)";

    // OTP: exactly 6 digits. */
    public static final String OTP = "^\\d{6}$";
    public static final String OTP_MSG = "The verification code must be 6 digits";

    // Web links must start with http:// or https://. */
    public static final String URL = "^https?://\\S{3,}$";
    public static final String URL_OPTIONAL = "^$|" + URL;
    public static final String URL_MSG = "Enter a full link starting with http:// or https://";

    public static final String EMAIL_MSG = "Enter a valid email address";

    // Name on card: letters, spaces, . ' - (2-60). */
    public static final String CARD_HOLDER = "^[A-Za-z][A-Za-z .'-]{1,59}$";
    public static final String CARD_HOLDER_MSG = "Enter the name as it appears on the card";

    // Card security code: 3 digits (4 for American Express). */
    public static final String CVV = "^\\d{3,4}$";
    public static final String CVV_MSG = "The CVV is the 3-digit code on the back of the card (4 digits for Amex)";

    // Values used by the select boxes in the frontend. */
    public static final String EMPLOYMENT_TYPE = "^$|FULL_TIME|PART_TIME|CONTRACT|INTERNSHIP|TEMPORARY";
    public static final String GENDER = "^$|Male|Female|Other";
    public static final String RECOMMENDATION = "^$|RECOMMEND|NOT_RECOMMEND";
}