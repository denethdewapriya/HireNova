/* =====================================================
   HIRENOVA - CHANGE PASSWORD (logged-in candidate or employer)
   POST /api/auth/change-password   {currentPassword, newPassword, confirmPassword}
   The role comes from the login token on the server, not from this page.
   ===================================================== */

const API_BASE_URL = window.location.origin + "/api";

const token = localStorage.getItem("hirenova_token");
const role = String(localStorage.getItem("hirenova_role") || "").toUpperCase();

// Only candidates and employers use this page
if (!token || (role !== "CANDIDATE" && role !== "EMPLOYER")) {
    window.location.replace("login.html");
}

const dashboard = role === "EMPLOYER" ? "employer-dashboard.html" : "candidate-dashboard.html";
document.getElementById("backLink").setAttribute("href", dashboard);

const form = document.getElementById("changeForm");
const button = document.getElementById("changeBtn");
const messageBox = document.getElementById("loginMessage");


function showMessage(text, success) {
    messageBox.textContent = text || "";
    messageBox.style.color = success ? "#388e3c" : "#d32f2f";
}

function clearSession() {
    localStorage.removeItem("hirenova_token");
    localStorage.removeItem("hirenova_role");
    localStorage.removeItem("hirenova_email");
}

async function readError(response) {
    try {
        const data = await response.json();
        if (typeof data.message === "string") return data.message;
        const first = Object.values(data).find(v => typeof v === "string");
        if (first) return first;
    } catch (e) { /* not JSON */ }
    return `Something went wrong (${response.status}). Please try again.`;
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const currentPassword = document.getElementById("currentPassword").value;
    const newPassword = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!currentPassword) { showMessage("Enter your current password.", false); return; }
    if (newPassword.length < 8) { showMessage("New password must be at least 8 characters.", false); return; }
    if (newPassword !== confirmPassword) { showMessage("Passwords do not match.", false); return; }
    if (newPassword === currentPassword) { showMessage("The new password must be different from the current one.", false); return; }

    showMessage("", true);
    button.disabled = true;
    const idle = button.innerHTML;
    button.textContent = "Please wait...";

    let done = false;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
        });

        if (response.status === 401) {          // token expired or account deactivated
            clearSession();
            window.location.replace("login.html");
            return;
        }

        if (!response.ok) {
            showMessage(await readError(response), false);
            return;
        }

        const data = await response.json();
        done = true;
        showMessage(`${data.message} Please log in again with your new password...`, true);

        // log out on this browser, so the new password is really used from now on
        setTimeout(() => { clearSession(); window.location.replace("login.html"); }, 2000);

    } catch (error) {
        showMessage("Cannot connect to HireNova server.", false);
    } finally {
        if (!done) { button.disabled = false; button.innerHTML = idle; }
    }
});