const API_BASE_URL = window.location.origin + "/api";

document
    .getElementById("loginForm")
    .addEventListener("submit", async function (event) {

        event.preventDefault();

        const role = document.getElementById("role").value;
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (!role) {
            showMessage("Please select your account type.", false);
            return;
        }

        if (!email || !password) {
            showMessage("Please enter your email and password.", false);
            return;
        }

        // Email format (same rule as the backend) - shown under the field
        if (window.HNV && !HNV.validate(this, { email: "email" })) {
            showMessage("Please enter a valid email address.", false);
            return;
        }

        let url;

        if (role === "EMPLOYER") {

            url = `${API_BASE_URL}/employers/login`;

        } else if (role === "CANDIDATE") {

            url = `${API_BASE_URL}/candidates/login`;

        } else {

            showMessage("Invalid account type.", false);
            return;
        }


        try {

            const response = await fetch(url, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });


            const responseText = await response.text();


            if (!response.ok) {

                let errorMessage =
                    "Invalid email or password.";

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
                        errorMessage = responseText;
                    }

                }

                showMessage(errorMessage, false);

                return;
            }


            let token = "";


            // Candidate

            if (role === "CANDIDATE") {

                try {

                    const data =
                        JSON.parse(responseText);

                    token = data.token || "";

                } catch (error) {

                    console.error(
                        "Candidate login JSON error:",
                        error
                    );

                    showMessage(
                        "Invalid login response from server.",
                        false
                    );

                    return;
                }
            }


            // Employer

            if (role === "EMPLOYER") {

                try {

                    const data =
                        JSON.parse(responseText);

                    token =
                        data.token ||
                        responseText.trim();

                } catch (error) {

                    token = responseText.trim();
                }
            }


            if (!token) {

                showMessage(
                    "Login successful, but no authentication token was received.",
                    false
                );

                return;
            }


            // Save authentication

            localStorage.setItem(
                "hirenova_token",
                token
            );

            localStorage.setItem(
                "hirenova_role",
                role
            );

            localStorage.setItem(
                "hirenova_email",
                email
            );


            console.log("Login successful");
            console.log("Role:", role);


            showMessage(
                "Login successful!",
                true
            );


            // Redirect

            setTimeout(() => {

                if (role === "EMPLOYER") {

                    window.location.replace(
                        "employer-dashboard.html"
                    );

                } else if (role === "CANDIDATE") {

                    window.location.replace(
                        "candidate-dashboard.html"
                    );

                }

            }, 500);


        } catch (error) {

            console.error("Login error:", error);

            showMessage(
                "Cannot connect to HireNova server.",
                false
            );
        }

    });


function showMessage(message, success) {

    const element =
        document.getElementById("loginMessage");

    if (!element) return;

    element.textContent = message;

    element.style.color =
        success
            ? "#388e3c"
            : "#d32f2f";
}