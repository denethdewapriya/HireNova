/* =====================================================
   HIRENOVA — ADMIN · INTERVIEWERS
   Main Admin: view all · Sub Admin: create / edit / deactivate / reactivate
   Page logic lives in admin-staff.js
   ===================================================== */
window.HireNovaStaffPage({
    endpoint: "/admin/interviewers",
    dataKey: "interviewers",
    title: "Interviewers",
    singular: "Interviewer"
});