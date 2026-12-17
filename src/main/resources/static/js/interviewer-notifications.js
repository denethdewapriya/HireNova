/* =========================================================
   INTERVIEWER NOTIFICATIONS
========================================================= */

const NOTIFICATION_API =
    window.location.origin + "/api/notifications";

const notificationToken =
    localStorage.getItem("hirenova_token");

const notificationRole =
    localStorage.getItem("hirenova_role");

let currentInterviewerId = null;
let interviewerNotifications = [];


/* =========================================================
   AUTH
========================================================= */

if (!notificationToken ||
    notificationRole !== "INTERVIEWER") {

    console.warn(
        "Interviewer notification authentication required."
    );
}


/* =========================================================
   INITIALIZE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /*
     * Get interviewer ID from the existing
     * interviews endpoint.
     */

    loadInterviewerId();

    setupNotificationEvents();

});


/* =========================================================
   GET INTERVIEWER ID
========================================================= */

async function loadInterviewerId() {

    if (!notificationToken) {
        return;
    }

    try {

        const response = await fetch(
            window.location.origin + "/api/interviewers/interviews",
            {
                method: "GET",

                headers: {
                    "Authorization":
                        `Bearer ${notificationToken}`
                }
            }
        );


        if (!response.ok) {
            return;
        }


        const interviews =
            await response.json();


        if (interviews &&
            interviews.length > 0 &&
            interviews[0].interviewerId) {

            currentInterviewerId =
                interviews[0].interviewerId;

            loadNotifications();

        }

    } catch (error) {

        console.error(
            "Unable to identify interviewer:",
            error
        );
    }
}


/* =========================================================
   LOAD NOTIFICATIONS
========================================================= */

async function loadNotifications() {

    if (!currentInterviewerId) {
        return;
    }


    try {

        const response = await fetch(
            `${NOTIFICATION_API}/my?recipientType=INTERVIEWER&recipientId=${currentInterviewerId}`,
            {
                method: "GET",

                headers: {
                    "Authorization":
                        `Bearer ${notificationToken}`
                }
            }
        );


        if (response.status === 401 ||
            response.status === 403) {

            console.warn(
                "Notification authorization failed."
            );

            return;
        }


        if (!response.ok) {
            throw new Error(
                "Failed to load notifications."
            );
        }


        interviewerNotifications =
            await response.json();


        renderNotificationBadge();

        renderNotifications();

    } catch (error) {

        console.error(
            "Notification loading error:",
            error
        );
    }
}


/* =========================================================
   RENDER BADGE
========================================================= */

function renderNotificationBadge() {

    const badge =
        document.getElementById(
            "notificationBadge"
        );


    if (!badge) {
        return;
    }


    const unreadCount =
        interviewerNotifications.filter(
            notification =>
                !notification.read
        ).length;


    badge.textContent =
        unreadCount > 9
            ? "9+"
            : unreadCount;


    if (unreadCount === 0) {

        badge.classList.add(
            "notification-badge-empty"
        );

    } else {

        badge.classList.remove(
            "notification-badge-empty"
        );
    }
}


/* =========================================================
   RENDER NOTIFICATIONS
========================================================= */

function renderNotifications() {

    const list =
        document.getElementById(
            "notificationModalList"
        );


    if (!list) {
        return;
    }


    if (
        !interviewerNotifications ||
        interviewerNotifications.length === 0
    ) {

        list.innerHTML = `
            <div class="notification-empty-state">

                <div class="notification-empty-icon">
                    <i class="fa-regular fa-bell-slash"></i>
                </div>

                <h3>No Notifications</h3>

                <p>
                    You don't have any notifications yet.
                </p>

            </div>
        `;

        return;
    }


    list.innerHTML =
        interviewerNotifications
            .map(notification =>
                createNotificationHTML(
                    notification
                )
            )
            .join("");
}


/* =========================================================
   CREATE NOTIFICATION HTML
========================================================= */

function createNotificationHTML(
    notification
) {

    const title =
        notification.subject ||
        notification.title ||
        getNotificationTitle(
            notification.notificationType
        );


    const message =
        notification.message ||
        notification.messageText ||
        "You have a new notification.";


    const unreadClass =
        notification.read
            ? ""
            : "unread";


    const notificationId =
        notification.notificationId;


    return `
        <div
            class="notification-item ${unreadClass}"
            data-id="${notificationId}"
        >

            <div class="notification-item-icon">
                <i class="${getNotificationIcon(
                    notification.notificationType
                )}"></i>
            </div>


            <div class="notification-item-content">

                <div class="notification-item-header">

                    <h4>
                        ${escapeNotificationHTML(title)}
                    </h4>

                    ${
                        !notification.read
                            ? `
                                <span class="unread-dot"></span>
                              `
                            : ""
                    }

                </div>


                <p>
                    ${escapeNotificationHTML(message)}
                </p>


                <div class="notification-item-footer">

                    <span>
                        ${formatNotificationDate(
                            notification.createdAt
                        )}
                    </span>

                    ${
                        !notification.read
                            ? `
                                <button
                                    class="mark-read-btn"
                                    data-notification-id="${notificationId}"
                                >
                                    Mark as read
                                </button>
                              `
                            : `
                                <span class="read-label">
                                    <i class="fa-solid fa-check"></i>
                                    Read
                                </span>
                              `
                    }

                </div>

            </div>

        </div>
    `;
}


/* =========================================================
   OPEN NOTIFICATION MODAL
========================================================= */

function openNotificationModal() {

    const modal =
        document.getElementById(
            "notificationModal"
        );


    if (!modal) {
        return;
    }


    modal.classList.remove("hidden");

    renderNotifications();

}


/* =========================================================
   CLOSE NOTIFICATION MODAL
========================================================= */

function closeNotificationModal() {

    const modal =
        document.getElementById(
            "notificationModal"
        );


    if (!modal) {
        return;
    }


    modal.classList.add("hidden");
}


/* =========================================================
   MARK AS READ
========================================================= */

async function markNotificationAsRead(
    notificationId
) {

    if (!notificationId) {
        return;
    }


    try {

        const response = await fetch(
            `${NOTIFICATION_API}/${notificationId}/read`,
            {
                method: "PUT",

                headers: {
                    "Authorization":
                        `Bearer ${notificationToken}`
                }
            }
        );


        if (!response.ok) {

            throw new Error(
                "Unable to mark notification as read."
            );
        }


        /*
         * Update local notification state
         */

        const notification =
            interviewerNotifications.find(
                item =>
                    item.notificationId ==
                    notificationId
            );


        if (notification) {
            notification.read = true;
        }


        renderNotifications();

        renderNotificationBadge();


    } catch (error) {

        console.error(
            "Mark notification read error:",
            error
        );
    }
}


/* =========================================================
   MARK ALL AS READ
========================================================= */

async function markAllNotificationsAsRead() {

    if (!currentInterviewerId) {
        return;
    }


    try {

        const response = await fetch(
            `${NOTIFICATION_API}/read-all?recipientType=INTERVIEWER&recipientId=${currentInterviewerId}`,
            {
                method: "PUT",

                headers: {
                    "Authorization":
                        `Bearer ${notificationToken}`
                }
            }
        );


        if (!response.ok) {

            throw new Error(
                "Unable to mark all notifications as read."
            );
        }


        interviewerNotifications.forEach(
            notification => {
                notification.read = true;
            }
        );


        renderNotifications();

        renderNotificationBadge();


        showNotificationToast(
            "All notifications marked as read."
        );


    } catch (error) {

        console.error(
            "Mark all notifications error:",
            error
        );

        showNotificationToast(
            "Unable to mark notifications as read.",
            "error"
        );
    }
}


/* =========================================================
   EVENT SETUP
========================================================= */

function setupNotificationEvents() {

    const notificationBtn =
        document.getElementById(
            "notificationBtn"
        );


    if (notificationBtn) {

        notificationBtn.addEventListener(
            "click",
            openNotificationModal
        );
    }


    const closeBtn =
        document.getElementById(
            "closeNotificationModal"
        );


    if (closeBtn) {

        closeBtn.addEventListener(
            "click",
            closeNotificationModal
        );
    }


    const modal =
        document.getElementById(
            "notificationModal"
        );


    if (modal) {

        const overlay =
            modal.querySelector(
                ".modal-overlay"
            );


        if (overlay) {

            overlay.addEventListener(
                "click",
                closeNotificationModal
            );
        }
    }


    /*
     * Event delegation for Mark as Read buttons.
     */

    document.addEventListener(
        "click",
        event => {

            const button =
                event.target.closest(
                    ".mark-read-btn"
                );


            if (!button) {
                return;
            }


            const id =
                button.dataset.notificationId;


            markNotificationAsRead(id);

        }
    );
}


/* =========================================================
   NOTIFICATION ICON
========================================================= */

function getNotificationIcon(type) {

    if (!type) {
        return "fa-regular fa-bell";
    }


    const normalized =
        type.toUpperCase();


    if (
        normalized.includes("INTERVIEW")
    ) {

        return "fa-solid fa-calendar-check";
    }


    if (
        normalized.includes("FEEDBACK")
    ) {

        return "fa-solid fa-comment-dots";
    }


    if (
        normalized.includes("CANCEL")
    ) {

        return "fa-solid fa-calendar-xmark";
    }


    if (
        normalized.includes("COMPLETE")
    ) {

        return "fa-solid fa-circle-check";
    }


    return "fa-regular fa-bell";
}


/* =========================================================
   NOTIFICATION TITLE
========================================================= */

function getNotificationTitle(type) {

    if (!type) {
        return "New Notification";
    }


    return type
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, char =>
            char.toUpperCase()
        );
}


/* =========================================================
   DATE FORMAT
========================================================= */

function formatNotificationDate(
    value
) {

    if (!value) {
        return "";
    }


    const date =
        new Date(value);


    if (Number.isNaN(
        date.getTime()
    )) {

        return "";
    }


    return date.toLocaleString(
        "en-US",
        {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}


/* =========================================================
   ESCAPE HTML
========================================================= */

function escapeNotificationHTML(
    value
) {

    if (
        value === null ||
        value === undefined
    ) {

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

function showNotificationToast(
    message,
    type = "success"
) {

    const container =
        document.getElementById(
            "toastContainer"
        );


    if (!container) {
        return;
    }


    const toast =
        document.createElement("div");


    toast.className =
        `toast ${type}`;


    toast.textContent =
        message;


    container.appendChild(toast);


    setTimeout(() => {

        toast.remove();

    }, 3000);
}