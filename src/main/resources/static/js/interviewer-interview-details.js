/* =========================================================
   INTERVIEW DETAILS
========================================================= */

const API_BASE = window.location.origin + "/api";

const token = localStorage.getItem("hirenova_token");
const role = localStorage.getItem("hirenova_role");
const email = localStorage.getItem("hirenova_email");

let interview = null;
let interviewerId = null;


/* =========================================================
   AUTH
========================================================= */

if (!token || role !== "INTERVIEWER") {
    window.location.href = "staff-login.html";
}


/* =========================================================
   GET INTERVIEW ID
========================================================= */

const urlParams = new URLSearchParams(window.location.search);

const interviewId = urlParams.get("id");


/* =========================================================
   DOM
========================================================= */

const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const detailsSection = document.getElementById("detailsSection");

const errorMessage = document.getElementById("errorMessage");

const statusBadge = document.getElementById("statusBadge");

const startInterviewBtn =
    document.getElementById("startInterviewBtn");

const completeInterviewBtn =
    document.getElementById("completeInterviewBtn");


/* =========================================================
   INITIAL LOAD
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    if (!interviewId) {
        showError("Interview ID was not provided.");
        return;
    }

    loadInterview();

    setupEvents();

});


/* =========================================================
   LOAD INTERVIEW
========================================================= */

async function loadInterview() {

    showLoading();

    try {

        const response = await fetch(
            `${API_BASE}/interviewers/interviews/${interviewId}`,
            {
                method: "GET",

                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            }
        );


        if (response.status === 401 || response.status === 403) {

            localStorage.clear();

            window.location.href = "staff-login.html";

            return;
        }


        if (!response.ok) {

            const text = await response.text();

            throw new Error(
                text || "Failed to load interview."
            );
        }


        interview = await response.json();

        interviewerId = interview.interviewerId;

        renderInterview(interview);

        loadNotifications();

    } catch (error) {

        console.error("Interview loading error:", error);

        showError(
            error.message ||
            "Unable to load interview details."
        );
    }
}


/* =========================================================
   RENDER INTERVIEW
========================================================= */

function renderInterview(data) {

    loadingState.classList.add("hidden");

    errorState.classList.add("hidden");

    detailsSection.classList.remove("hidden");


    /* IDs */

    document.getElementById("interviewId").textContent =
        data.interviewId ?? "-";

    document.getElementById("applicationId").textContent =
        data.applicationId ?? "-";

    document.getElementById("candidateId").textContent =
        data.candidateId ?? "-";

    document.getElementById("interviewerId").textContent =
        data.interviewerId ?? "-";


    /* Job */

    document.getElementById("jobTitle").textContent =
        data.jobTitle || "-";


    /* Candidate */

    const candidateName =
        data.candidateName || "Candidate";

    document.getElementById("candidateName").textContent =
        candidateName;

    document.getElementById("candidateEmail").textContent =
        data.candidateEmail || "-";

    document.getElementById("candidateEmailInfo").textContent =
        data.candidateEmail || "-";


    document.getElementById("candidateAvatar").textContent =
        getInitials(candidateName);


    /* Interviewer */

    document.getElementById("interviewerName").textContent =
        data.interviewerName || "-";


    /* Date */

    document.getElementById("interviewDateTime").textContent =
        formatDateTime(data.interviewDateTime);


    /* Type */

    document.getElementById("interviewType").textContent =
        formatInterviewType(data.interviewType);


    /* Status */

    document.getElementById("interviewStatus").textContent =
        formatStatus(data.status);

    updateStatusBadge(data.status);


    /* Meeting */

    const meetingLink =
        document.getElementById("meetingLink");

    if (data.meetingLink) {

        meetingLink.href = data.meetingLink;

        meetingLink.textContent = "Open Meeting Link";

    } else {

        meetingLink.removeAttribute("href");

        meetingLink.textContent = "Not available";
    }


    /* Location */

    document.getElementById("location").textContent =
        data.location || "Not specified";


    /* Buttons */

    updateActionButtons(data.status);
}


/* =========================================================
   STATUS BADGE
========================================================= */

function updateStatusBadge(status) {

    const formatted = formatStatus(status);

    statusBadge.textContent = formatted;

    statusBadge.className = "status-badge";


    if (!status) {
        return;
    }


    const normalized =
        status.toUpperCase().replace("_", "-");


    if (normalized === "SCHEDULED") {

        statusBadge.classList.add("status-scheduled");

    } else if (normalized === "IN-PROGRESS") {

        statusBadge.classList.add("status-in-progress");

    } else if (normalized === "COMPLETED") {

        statusBadge.classList.add("status-completed");

    } else if (normalized === "CANCELLED") {

        statusBadge.classList.add("status-cancelled");
    }
}


/* =========================================================
   ACTION BUTTONS
========================================================= */

function updateActionButtons(status) {

    startInterviewBtn.disabled = true;

    completeInterviewBtn.disabled = true;


    if (status === "SCHEDULED") {

        startInterviewBtn.disabled = false;

    } else if (status === "IN_PROGRESS") {

        completeInterviewBtn.disabled = false;
    }
}


/* =========================================================
   START INTERVIEW
========================================================= */

async function startInterview() {

    if (!interview) {
        return;
    }


    const confirmed = confirm(
        "Are you sure you want to start this interview?"
    );

    if (!confirmed) {
        return;
    }


    startInterviewBtn.disabled = true;

    startInterviewBtn.innerHTML =
        `<i class="fa-solid fa-spinner fa-spin"></i> Starting...`;


    try {

        const response = await fetch(
            `${API_BASE}/interviewers/interviews/${interview.interviewId}/start`,
            {
                method: "PUT",

                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            }
        );


        if (response.status === 401 ||
            response.status === 403) {

            showToast(
                "You are not authorized to start this interview.",
                "error"
            );

            return;
        }


        if (!response.ok) {

            const text = await response.text();

            throw new Error(
                text || "Failed to start interview."
            );
        }


        showToast(
            "Interview started successfully.",
            "success"
        );


        await loadInterview();


    } catch (error) {

        console.error(error);

        showToast(
            error.message || "Failed to start interview.",
            "error"
        );

        updateActionButtons(interview.status);

    } finally {

        startInterviewBtn.innerHTML =
            `<i class="fa-solid fa-play"></i> Start Interview`;
    }
}


/* =========================================================
   COMPLETE INTERVIEW
========================================================= */

async function completeInterview() {

    if (!interview) {
        return;
    }


    const confirmed = confirm(
        "Are you sure you want to complete this interview?"
    );

    if (!confirmed) {
        return;
    }


    completeInterviewBtn.disabled = true;

    completeInterviewBtn.innerHTML =
        `<i class="fa-solid fa-spinner fa-spin"></i> Completing...`;


    try {

        const response = await fetch(
            `${API_BASE}/interviewers/interviews/${interview.interviewId}/complete`,
            {
                method: "PUT",

                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            }
        );


        if (response.status === 401 ||
            response.status === 403) {

            showToast(
                "You are not authorized to complete this interview.",
                "error"
            );

            return;
        }


        if (!response.ok) {

            const text = await response.text();

            throw new Error(
                text || "Failed to complete interview."
            );
        }


        showToast(
            "Interview completed successfully.",
            "success"
        );


        await loadInterview();


    } catch (error) {

        console.error(error);

        showToast(
            error.message || "Failed to complete interview.",
            "error"
        );

    } finally {

        completeInterviewBtn.innerHTML =
            `<i class="fa-solid fa-check"></i> Complete Interview`;
    }
}


/* =========================================================
   PROFILE
========================================================= */

async function openProfile() {

    if (!interviewerId) {

        showToast(
            "Interviewer information is not available.",
            "error"
        );

        return;
    }


    try {

        const response = await fetch(
            `${API_BASE}/interviewers/me`,
            {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );


        if (!response.ok) {

            throw new Error(
                "Unable to load profile."
            );
        }


        const profile = await response.json();


        document.getElementById("profileFirstName").textContent =
            profile.firstName || "-";

        document.getElementById("profileLastName").textContent =
            profile.lastName || "-";

        document.getElementById("profileEmail").textContent =
            profile.email || "-";

        document.getElementById("profileContact").textContent =
            profile.contactNumber || "-";


        document
            .getElementById("profileModal")
            .classList.remove("hidden");


    } catch (error) {

        console.error(error);

        showToast(
            "Unable to load profile.",
            "error"
        );
    }
}


/* =========================================================
   NOTIFICATIONS
========================================================= */

async function loadNotifications() {

    if (!interviewerId) {
        return;
    }


    try {

        const response = await fetch(
            `${API_BASE}/notifications/my?recipientType=INTERVIEWER&recipientId=${interviewerId}`,
            {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );


        if (!response.ok) {
            return;
        }


        const notifications = await response.json();

        renderNotifications(notifications);

    } catch (error) {

        console.error(
            "Notification loading error:",
            error
        );
    }
}


/* =========================================================
   RENDER NOTIFICATIONS
========================================================= */

function renderNotifications(notifications) {

    const list =
        document.getElementById("notificationModalList");

    const badge =
        document.getElementById("notificationBadge");


    if (!notifications || notifications.length === 0) {

        badge.textContent = "0";

        list.innerHTML = `
            <div class="notification-empty">
                No notifications.
            </div>
        `;

        return;
    }


    const unreadCount =
        notifications.filter(
            n => !n.read
        ).length;


    badge.textContent =
        unreadCount > 9
            ? "9+"
            : unreadCount;


    list.innerHTML =
        notifications
            .slice(0, 10)
            .map(notification => {

                const title =
                    notification.subject ||
                    notification.title ||
                    "Notification";

                const message =
                    notification.message ||
                    notification.messageText ||
                    "";

                return `
                    <div class="notification-item ${
                        notification.read ? "" : "unread"
                    }">

                        <h4>
                            ${escapeHTML(title)}
                        </h4>

                        <p>
                            ${escapeHTML(message)}
                        </p>

                    </div>
                `;

            })
            .join("");
}


/* =========================================================
   SETUP EVENTS
========================================================= */

function setupEvents() {

    /* Back */

    document
        .getElementById("backBtn")
        .addEventListener("click", () => {

            window.location.href =
                "interviewer-interviews.html";
        });


    /* Start */

    startInterviewBtn.addEventListener(
        "click",
        startInterview
    );


    /* Complete */

    completeInterviewBtn.addEventListener(
        "click",
        completeInterview
    );


    /* Profile */

    document
        .getElementById("profileBtn")
        .addEventListener("click", openProfile);


    document
        .getElementById("profileNavBtn")
        .addEventListener("click", (event) => {

            event.preventDefault();

            openProfile();
        });


    /* Close Profile */

    document
        .getElementById("closeProfileModal")
        .addEventListener("click", closeProfile);


    document
        .getElementById("closeProfileBtn")
        .addEventListener("click", closeProfile);


    /* Notification */

    document
        .getElementById("notificationBtn")
        .addEventListener("click", () => {

            document
                .getElementById("notificationModal")
                .classList.remove("hidden");
        });


    document
        .getElementById("closeNotificationModal")
        .addEventListener("click", closeNotifications);


    /* Retry */

    document
        .getElementById("retryBtn")
        .addEventListener("click", loadInterview);


    /* Logout */

    document
        .getElementById("logoutBtn")
        .addEventListener("click", logout);


    /* Close modals by overlay */

    document
        .querySelectorAll(".modal-overlay")
        .forEach(overlay => {

            overlay.addEventListener("click", () => {

                overlay
                    .parentElement
                    .classList.add("hidden");

            });

        });
}


/* =========================================================
   CLOSE PROFILE
========================================================= */

function closeProfile() {

    document
        .getElementById("profileModal")
        .classList.add("hidden");
}


/* =========================================================
   CLOSE NOTIFICATIONS
========================================================= */

function closeNotifications() {

    document
        .getElementById("notificationModal")
        .classList.add("hidden");
}


/* =========================================================
   LOADING
========================================================= */

function showLoading() {

    loadingState.classList.remove("hidden");

    errorState.classList.add("hidden");

    detailsSection.classList.add("hidden");
}


/* =========================================================
   ERROR
========================================================= */

function showError(message) {

    loadingState.classList.add("hidden");

    detailsSection.classList.add("hidden");

    errorState.classList.remove("hidden");

    errorMessage.textContent =
        message || "Something went wrong.";
}


/* =========================================================
   FORMAT DATE
========================================================= */

function formatDateTime(value) {

    if (!value) {
        return "-";
    }


    const date = new Date(value);


    if (Number.isNaN(date.getTime())) {
        return value;
    }


    return date.toLocaleString(
        "en-US",
        {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}


/* =========================================================
   FORMAT STATUS
========================================================= */

function formatStatus(status) {

    if (!status) {
        return "-";
    }


    return status
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, char =>
            char.toUpperCase()
        );
}


/* =========================================================
   FORMAT INTERVIEW TYPE
========================================================= */

function formatInterviewType(type) {

    if (!type) {
        return "-";
    }


    return type
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, char =>
            char.toUpperCase()
        );
}


/* =========================================================
   INITIALS
========================================================= */

function getInitials(name) {

    if (!name) {
        return "C";
    }


    const parts =
        name.trim().split(/\s+/);


    if (parts.length === 1) {

        return parts[0]
            .substring(0, 2)
            .toUpperCase();
    }


    return (
        parts[0][0] +
        parts[parts.length - 1][0]
    ).toUpperCase();
}


/* =========================================================
   ESCAPE HTML
========================================================= */

function escapeHTML(value) {

    if (value === null ||
        value === undefined) {

        return "";
    }


    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


/* =========================================================
   TOAST
========================================================= */

function showToast(message, type = "success") {

    const container =
        document.getElementById("toastContainer");


    const toast =
        document.createElement("div");

    toast.className =
        `toast ${type}`;

    toast.textContent =
        message;


    container.appendChild(toast);


    setTimeout(() => {

        toast.remove();

    }, 3500);
}


/* =========================================================
   LOGOUT
========================================================= */

function logout() {

    localStorage.removeItem("hirenova_token");
    localStorage.removeItem("hirenova_role");
    localStorage.removeItem("hirenova_email");

    window.location.href =
        "staff-login.html";
}