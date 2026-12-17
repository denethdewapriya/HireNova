/* =====================================================
   HIRENOVA - FORGOT PASSWORD (candidate + employer)
   Step 1: POST /api/auth/forgot-password   {email, role}  -> a 6-digit code is emailed
   Step 2: POST /api/auth/reset-password    {email, role, code, newPassword, confirmPassword}
   ===================================================== */

const API_BASE_URL = window.location.origin + "/api";

const requestForm = document.getElementById("requestForm");
const resetForm = document.getElementById("resetForm");
const sendBtn = document.getElementById("sendBtn");
const resetBtn = document.getElementById("resetBtn");
const resendBtn = document.getElementById("resendBtn");
const messageBox = document.getElementById("loginMessage");

let resendTimer = null;


function showMessage(text, success) {
    messageBox.textContent = text || "";
    messageBox.style.color = success ? "#388e3c" : "#d32f2f";
}

// The server answers {message} or, for a field error, {field: "text"}. Show one readable line.
async function readError(response) {
    try {
        const data = await response.json();
        if (typeof data.message === "string") return data.message;
        const first = Object.values(data).find(v => typeof v === "string");
        if (first) return first;
    } catch (e) { /* not JSON */ }
    return `Something went wrong (${response.status}). Please try again.`;
}

async function post(path, body) {
    return fetch(`${API_BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
}

function setBusy(button, busy, idleHtml) {
    button.disabled = busy;
    if (busy) button.dataset.idle = button.innerHTML;
    button.innerHTML = busy ? "Please wait..." : (idleHtml || button.dataset.idle || button.innerHTML);
}

// "Resend code" waits 60 seconds (the server enforces the same rule)
function startResendCooldown(seconds) {
    clearInterval(resendTimer);
    let left = seconds;
    resendBtn.disabled = true;
    resendBtn.textContent = `Resend code (${left}s)`;
    resendTimer = setInterval(() => {
        left--;
        if (left <= 0) {
            clearInterval(resendTimer);
            resendBtn.disabled = false;
            resendBtn.textContent = "Resend code";
        } else {
            resendBtn.textContent = `Resend code (${left}s)`;
        }
    }, 1000);
}

function currentRole() { return document.getElementById("role").value; }
function currentEmail() { return document.getElementById("email").value.trim(); }

// ---------- step 1 ----------
async function requestCode(isResend) {

    const role = currentRole();
    const email = currentEmail();

    if (!role) { showMessage("Please choose Employer or Candidate.", false); return; }
    if (!email) { showMessage("Please enter your email.", false); return; }
    if (window.HNV && !HNV.validate(requestForm, { email: "email" })) {
        showMessage("Please enter a valid email address.", false);
        return;
    }

    showMessage("", true);
    setBusy(sendBtn, true);

    try {
        const response = await post("/auth/forgot-password", { email, role });

        if (!response.ok) {
            showMessage(await readError(response), false);
            return;
        }

        const data = await response.json();

        requestForm.hidden = true;
        resetForm.hidden = false;
        document.getElementById("pageSub").textContent = "Enter the code and choose a new password.";
        document.getElementById("sentNote").textContent =
            `If an account exists for ${email}, a code is on its way (check spam too). It is valid for 10 minutes.`;
        showMessage(isResend ? "We sent you a new code." : data.message, true);
        startResendCooldown(60);
        document.getElementById("otp").focus();

    } catch (error) {
        showMessage("Cannot connect to HireNova server.", false);
    } finally {
        setBusy(sendBtn, false);
    }
}

requestForm.addEventListener("submit", (event) => {
    event.preventDefault();
    requestCode(false);
});

resendBtn.addEventListener("click", async () => {
    if (resendBtn.disabled) return;
    resendBtn.disabled = true;
    try {
        const response = await post("/auth/forgot-password", { email: currentEmail(), role: currentRole() });
        if (response.ok) {
            showMessage("If the email is registered, a new code was sent.", true);
            startResendCooldown(60);
        } else {
            showMessage(await readError(response), false);
            startResendCooldown(15);
        }
    } catch (error) {
        showMessage("Cannot connect to HireNova server.", false);
        resendBtn.disabled = false;
    }
});

document.getElementById("changeEmailBtn").addEventListener("click", () => {
    clearInterval(resendTimer);
    resetForm.hidden = true;
    requestForm.hidden = false;
    document.getElementById("pageSub").textContent = "Choose your account type and email. We'll send you a 6-digit code.";
    showMessage("", true);
    document.getElementById("email").focus();
});

// ---------- step 2 ----------
resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const code = document.getElementById("otp").value.trim();
    const newPassword = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!/^\d{6}$/.test(code)) { showMessage("Enter the 6-digit code from your email.", false); return; }
    if (newPassword.length < 8) { showMessage("Password must be at least 8 characters.", false); return; }
    if (newPassword !== confirmPassword) { showMessage("Passwords do not match.", false); return; }

    showMessage("", true);
    setBusy(resetBtn, true);
    let succeeded = false;

    try {
        const response = await post("/auth/reset-password", {
            email: currentEmail(), role: currentRole(), code, newPassword, confirmPassword
        });

        if (!response.ok) {
            showMessage(await readError(response), false);
            return;
        }

        const data = await response.json();
        succeeded = true;
        clearInterval(resendTimer);
        showMessage(`${data.message} Taking you to the login page...`, true);
        setTimeout(() => { window.location.replace("login.html"); }, 2000);

    } catch (error) {
        showMessage("Cannot connect to HireNova server.", false);
    } finally {
        // on success the button stays off while we go to the login page
        if (succeeded) resetBtn.innerHTML = 'Reset password <i class="fa-solid fa-arrow-right"></i>';
        else setBusy(resetBtn, false);
    }
});