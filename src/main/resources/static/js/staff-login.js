const API_BASE_URL = window.location.origin + "/api";

document
    .getElementById("staffLoginForm")
    .addEventListener("submit", async function (event) {

        event.preventDefault();

        const selectedRole =
            document.getElementById("staffRole").value;

        const email =
            document.getElementById("staffEmail").value.trim();

        const password =
            document.getElementById("staffPassword").value;


        // =========================
        // VALIDATION
        // =========================

        if (!selectedRole) {

            showStaffMessage(
                "Please select your staff role.",
                false
            );

            return;
        }


        if (!email || !password) {

            showStaffMessage(
                "Please enter your email and password.",
                false
            );

            return;
        }

        // Email format (same rule as the backend) - shown under the field
        if (window.HNV && !HNV.validate(this, { staffEmail: "email" })) {
            showStaffMessage("Please enter a valid email address.", false);
            return;
        }


        let url;


        // =========================
        // LOGIN ENDPOINT
        // =========================

        if (selectedRole === "RECRUITMENT_OFFICER") {

            url =
                `${API_BASE_URL}/recruitment-officers/login`;

        } else if (selectedRole === "INTERVIEWER") {

            url =
                `${API_BASE_URL}/interviewers/login`;

        } else if (
            selectedRole === "MAIN_ADMIN" ||
            selectedRole === "SUB_ADMIN"
        ) {

            // Both Admin types use the same endpoint
            url =
                `${API_BASE_URL}/admin/login`;

        } else {

            showStaffMessage(
                "Invalid staff role.",
                false
            );

            return;
        }


        // =========================
        // LOGIN REQUEST
        // =========================

        try {

            const response =
                await fetch(url, {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        email: email,
                        password: password
                    })

                });


            const responseText =
                await response.text();


            // =========================
            // LOGIN ERROR
            // =========================

            if (!response.ok) {

                let errorMessage =
                    "Invalid staff email or password.";

                try {

                    const errorData =
                        JSON.parse(responseText);

                    errorMessage =
                        errorData.message ||
                        errorData.error ||
                        responseText ||
                        errorMessage;

                } catch (error) {

                    if (responseText) {

                        errorMessage =
                            responseText;

                    }

                }


                showStaffMessage(
                    errorMessage,
                    false
                );

                return;
            }


            // =========================
            // PARSE LOGIN RESPONSE
            // =========================

            let token = "";
            let backendRole = "";


            try {

                const data =
                    JSON.parse(responseText);


                token =
                    data.token ||
                    data.accessToken ||
                    "";


                /*
                 * Admin backend now returns:
                 *
                 * MAIN_ADMIN
                 * SUB_ADMIN
                 *
                 * RO / Interviewer endpoints
                 * also have their own JWT roles.
                 */

                backendRole =
                    data.role ||
                    data.adminType ||
                    "";


            } catch (error) {

                /*
                 * Fallback for endpoints
                 * that may return plain-text token.
                 */

                token =
                    responseText.trim();

            }


            // =========================
            // FALLBACK ROLE
            // =========================

            /*
             * Admin backend now sends the actual role.
             *
             * For RO / Interviewer, if the response
             * does not contain a role, use the
             * selected role from the dropdown.
             */

            if (!backendRole) {

                backendRole =
                    selectedRole;

            }


            // =========================
            // TOKEN VALIDATION
            // =========================

            if (!token) {

                showStaffMessage(
                    "Login successful, but no authentication token was received.",
                    false
                );

                return;
            }


            // =========================
            // VALIDATE ROLE
            // =========================

            const validRoles = [

                "MAIN_ADMIN",

                "SUB_ADMIN",

                "RECRUITMENT_OFFICER",

                "INTERVIEWER"

            ];


            if (
                !validRoles.includes(
                    backendRole
                )
            ) {

                console.error(
                    "Invalid backend role:",
                    backendRole
                );

                showStaffMessage(
                    "Invalid staff role received from server.",
                    false
                );

                return;
            }


            // =========================
            // SAVE AUTH DATA
            // =========================

            localStorage.setItem(
                "hirenova_token",
                token
            );


            localStorage.setItem(
                "hirenova_role",
                backendRole
            );


            localStorage.setItem(
                "hirenova_email",
                email
            );


            // =========================
            // DEBUG
            // =========================

            console.log(
                "================================="
            );

            console.log(
                "Staff login successful"
            );

            console.log(
                "Selected role:",
                selectedRole
            );

            console.log(
                "Backend role:",
                backendRole
            );

            console.log(
                "Email:",
                email
            );

            console.log(
                "Token exists:",
                !!token
            );

            console.log(
                "================================="
            );


            // =========================
            // SUCCESS MESSAGE
            // =========================

            showStaffMessage(
                "Login successful!",
                true
            );


            // =========================
            // REDIRECT
            // =========================

            setTimeout(() => {


                // -------------------------
                // MAIN ADMIN
                // -------------------------

                if (
                    backendRole ===
                    "MAIN_ADMIN"
                ) {

                    window.location.replace(
                        "admin-dashboard.html"
                    );

                    return;
                }


                // -------------------------
                // SUB ADMIN
                // -------------------------

                if (
                    backendRole ===
                    "SUB_ADMIN"
                ) {

                    window.location.replace(
                        "admin-sub-admins.html"
                    );

                    return;
                }


                // -------------------------
                // RECRUITMENT OFFICER
                // -------------------------

                if (
                    backendRole ===
                    "RECRUITMENT_OFFICER"
                ) {

                    window.location.replace(
                        "ro-dashboard.html"
                    );

                    return;
                }


                // -------------------------
                // INTERVIEWER
                // -------------------------

                if (
                    backendRole ===
                    "INTERVIEWER"
                ) {

                    window.location.replace(
                        "interviewer-dashboard.html"
                    );

                    return;
                }


            }, 500);


        } catch (error) {

            console.error(
                "Staff login error:",
                error
            );


            showStaffMessage(
                "Cannot connect to HireNova server.",
                false
            );

        }

    });


/* =====================================================
   SHOW LOGIN MESSAGE
   ===================================================== */

function showStaffMessage(
    message,
    success
) {

    const element =
        document.getElementById(
            "staffLoginMessage"
        );


    if (!element) {
        return;
    }


    element.textContent =
        message;


    element.style.color =
        success
            ? "#388e3c"
            : "#d32f2f";

}