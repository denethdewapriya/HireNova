const API_BASE_URL = window.location.origin + "/api";

const roleSelect =
    document.getElementById("role");

const employerFields =
    document.getElementById("employerFields");

const candidateFields =
    document.getElementById("candidateFields");

const emailInput =
    document.getElementById("email");

const otpInput =
    document.getElementById("otp");

const sendOtpBtn =
    document.getElementById("sendOtpBtn");

const verifyOtpBtn =
    document.getElementById("verifyOtpBtn");

const registerForm =
    document.getElementById("registerForm");

const registerBtn =
    document.getElementById("registerBtn");

const verificationMessage =
    document.getElementById("verificationMessage");

const registerMessage =
    document.getElementById("registerMessage");

const industrySelect =
    document.getElementById("industryId");


employerFields.style.display = "none";
candidateFields.style.display = "none";
registerForm.style.display = "none";

let emailVerified = false;


// ================= ROLE CHANGE =================

roleSelect.addEventListener("change", function () {

    emailVerified = false;

    registerForm.style.display = "none";

    verificationMessage.textContent = "";

    registerMessage.textContent = "";

    emailInput.disabled = false;
    otpInput.disabled = false;

    sendOtpBtn.disabled = false;
    verifyOtpBtn.disabled = false;

    sendOtpBtn.textContent = "Send OTP";
    verifyOtpBtn.textContent = "Verify";


    if (this.value === "EMPLOYER") {

        employerFields.style.display = "block";
        candidateFields.style.display = "none";

    } else if (this.value === "CANDIDATE") {

        employerFields.style.display = "none";
        candidateFields.style.display = "block";

    } else {

        employerFields.style.display = "none";
        candidateFields.style.display = "none";
    }

});


// ================= SEND OTP =================

sendOtpBtn.addEventListener("click", async function () {

    const role = roleSelect.value;
    const email = emailInput.value.trim();


    if (!role) {

        showVerificationMessage(
            "Please select Employer or Candidate.",
            false
        );

        return;
    }


    if (!email) {

        showVerificationMessage(
            "Please enter your email address.",
            false
        );

        return;
    }

    // Email format (same rule as the backend)
    if (!checkField(emailInput, "email")) {
        showVerificationMessage("Please enter a valid email address.", false);
        return;
    }


    let endpoint;


    if (role === "EMPLOYER") {

        endpoint =
            `${API_BASE_URL}/employers/send-verification`;

    } else if (role === "CANDIDATE") {

        endpoint =
            `${API_BASE_URL}/candidates/send-verification`;

    } else {

        return;
    }


    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = "Sending...";


    try {

        // const response = await fetch(
        //     `${endpoint}?email=${encodeURIComponent(email)}`,
        //     {
        //         method: "POST"
        //     }
        // );


        const response = await fetch(
            endpoint,
     {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            email: email
        })
    }
);


        const result =
            await response.text();


        if (response.ok) {

            showVerificationMessage(
                "Verification code sent to your email.",
                true
            );

        } else {

            showVerificationMessage(
                serverError(result, "Failed to send verification code.", { email: emailInput }),
                false
            );
        }


    } catch (error) {

        console.error(error);

        showVerificationMessage(
            "Cannot connect to HireNova server.",
            false
        );

    } finally {

        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = "Send OTP";
    }

});


// ================= VERIFY OTP =================

verifyOtpBtn.addEventListener("click", async function () {

    const role = roleSelect.value;

    const email =
        emailInput.value.trim();

    const otp =
        otpInput.value.trim();


    if (!role) {

        showVerificationMessage(
            "Please select an account type.",
            false
        );

        return;
    }


    if (!email) {

        showVerificationMessage(
            "Enter your email first.",
            false
        );

        return;
    }


    if (!otp) {

        showVerificationMessage(
            "Please enter the verification code.",
            false
        );

        return;
    }

    // The code is exactly 6 digits (same rule as the backend)
    if (!checkField(otpInput, "otp")) {
        showVerificationMessage("The verification code must be 6 digits.", false);
        return;
    }


    let endpoint;


    if (role === "EMPLOYER") {

        endpoint =
            `${API_BASE_URL}/employers/verify`;

    } else if (role === "CANDIDATE") {

        endpoint =
            `${API_BASE_URL}/candidates/verify`;

    }


    verifyOtpBtn.disabled = true;
    verifyOtpBtn.textContent = "Verifying...";


    try {

        const response =
            await fetch(endpoint, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    otp: otp
                })

            });


        const result =
            await response.text();


        if (response.ok) {

            emailVerified = true;


            showVerificationMessage(
                "✓ Email verified successfully!",
                true
            );


            emailInput.disabled = true;
            otpInput.disabled = true;

            sendOtpBtn.disabled = true;
            verifyOtpBtn.disabled = true;

            verifyOtpBtn.textContent = "Verified";


            registerForm.style.display = "block";


        } else {

            showVerificationMessage(
                serverError(result, "Invalid verification code.", { otp: otpInput, email: emailInput }),
                false
            );

            verifyOtpBtn.disabled = false;
            verifyOtpBtn.textContent = "Verify";
        }


    } catch (error) {

        console.error(error);

        showVerificationMessage(
            "Cannot connect to HireNova server.",
            false
        );

        verifyOtpBtn.disabled = false;
        verifyOtpBtn.textContent = "Verify";
    }

});


// ================= REGISTER =================

registerForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();


        if (!emailVerified) {

            showRegisterMessage(
                "Please verify your email first.",
                false
            );

            return;
        }


        const role =
            roleSelect.value;

        const email =
            emailInput.value.trim();

        const contactNumber =
            document
                .getElementById("contactNumber")
                .value.trim();

        const password =
            document
                .getElementById("password")
                .value;

        const confirmPassword =
            document
                .getElementById("confirmPassword")
                .value;


        // ---- Check the form with the SAME rules as the backend (js/validators.js) ----
        // Each problem is shown under its field; the first one is also shown below the button.

        const required = (message) => (v) => (v ? "" : message);
        const spec = {
            industryId: required("Please select your industry."),
            contactNumber: [required("Please enter your contact number."), "phone"],
            password: [required("Please create a password."), "password"],
            confirmPassword: [required("Please confirm your password."),
                HNV.sameAs("password", "Passwords do not match.")]
        };
        if (role === "EMPLOYER") {
            spec.companyName = [required("Please enter your company name."), HNV.length(2, 100, "Company name")];
        }
        if (role === "CANDIDATE") {
            spec.firstName = [required("Please enter your first name."), "name"];
            spec.lastName = [required("Please enter your last name."), "name"];
            spec.nic = [required("Please enter your NIC."), "nic"];
        }

        if (!HNV.validate(registerForm, spec)) {
            const first = registerForm.querySelector(".field-error");
            showRegisterMessage(first ? first.textContent : "Please fix the highlighted fields.", false);
            return;
        }


        let endpoint;
        let data;


        // ================= EMPLOYER =================

        if (role === "EMPLOYER") {

            endpoint =
                `${API_BASE_URL}/employers/register`;

            data = {

    companyName:
        document
            .getElementById("companyName")
            .value.trim(),

    email: email,

    password: password,

    confirmPassword:
        confirmPassword,

    contactNumber:
        contactNumber,

    industryId:
        Number(industrySelect.value)
};
        }


        // ================= CANDIDATE =================

        else if (role === "CANDIDATE") {

            endpoint =
                `${API_BASE_URL}/candidates/register`;

            data = {

    firstName:
        document
            .getElementById("firstName")
            .value.trim(),

    lastName:
        document
            .getElementById("lastName")
            .value.trim(),

    email: email,

    password: password,

    confirmPassword:
        confirmPassword,

    contactNumber:
        contactNumber,

    nic:
        document
            .getElementById("nic")
            .value.trim(),

    industryId:
        Number(industrySelect.value)
};
        } else {

            showRegisterMessage(
                "Please select an account type.",
                false
            );

            return;
        }


        registerBtn.disabled = true;
        registerBtn.textContent =
            "Creating Account...";


        try {

            const response =
                await fetch(
                    endpoint,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        body:
                            JSON.stringify(data)
                    }
                );


            const result =
                await response.text();


            if (response.ok) {

                showRegisterMessage(
                    "✓ Account created successfully! Redirecting to login...",
                    true
                );


                setTimeout(() => {

                    window.location.href =
                        "login.html";

                }, 2000);


            } else {

                showRegisterMessage(
                    serverError(result, "Registration failed."),
                    false
                );
            }


        } catch (error) {

            console.error(error);

            showRegisterMessage(
                "Cannot connect to HireNova server.",
                false
            );

        } finally {

            registerBtn.disabled = false;

            registerBtn.textContent =
                "Create Account";
        }

    }
);


// ================= MESSAGES =================

function showVerificationMessage(
    message,
    success
) {

    verificationMessage.textContent =
        message;

    verificationMessage.style.color =
        success
            ? "#388e3c"
            : "#d32f2f";
}

async function loadIndustries() {

    try {

        const response = await fetch(
          `${API_BASE_URL}/industries/active`
        );

        if (!response.ok) {
            throw new Error("Failed to load industries");
        }

        const industries = await response.json();

        industries.forEach(industry => {

            const option =
                document.createElement("option");

            option.value = industry.industryId;

            option.textContent =
                industry.industryName;

            industrySelect.appendChild(option);
        });

    } catch (error) {

        console.error(
            "Industry loading error:",
            error
        );

        industrySelect.innerHTML =
            `<option value="">Failed to load industries</option>`;
    }
}


function showRegisterMessage(
    message,
    success
) {

    registerMessage.textContent =
        message;

    registerMessage.style.color =
        success
            ? "#388e3c"
            : "#d32f2f";
}


loadIndustries();


// ================= VALIDATION HELPERS =================

// Checks one input with a shared rule and shows the message under it
function checkField(input, rule) {
    if (!window.HNV || !input) return true;
    HNV.clearError(input);
    const message = HNV.runRules(rule, input);
    if (message) {
        HNV.markError(input, message);
        input.focus();
        return false;
    }
    return true;
}

// Turns the server's reply into a readable message.
// The server sends { message, errors: { field: message } }; field errors are shown
// under the matching inputs (registration form fields, or the given extra inputs).
function serverError(responseText, fallback, extraInputs) {
    let data = null;
    try { data = JSON.parse(responseText); } catch { data = null; }

    if (data && typeof data === "object") {
        if (data.errors && window.HNV) {
            HNV.showServerErrors(registerForm, { errors: data.errors });
            Object.entries(extraInputs || {}).forEach(([field, input]) => {
                if (data.errors[field]) HNV.markError(input, data.errors[field]);
            });
        }
        return data.message || fallback;
    }
    // plain text reply (older endpoints)
    if (responseText && !String(responseText).trim().startsWith("<")) return responseText;
    return fallback;
}

if (window.HNV && registerForm) HNV.liveClear(registerForm);
if (window.HNV) [emailInput, otpInput].forEach(input => input && input.addEventListener("input", () => HNV.clearError(input)));