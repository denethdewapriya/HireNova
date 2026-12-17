/* =====================================================
   HIRENOVA — ADMIN · RECRUITMENT OFFICERS
   Main Admin: view all · Sub Admin: create / edit / deactivate / reactivate
   Page logic lives in admin-staff.js
   ===================================================== */
window.HireNovaStaffPage({
    endpoint: "/admin/recruitment-officers",
    dataKey: "officers",
    title: "Recruitment officers",
    singular: "Recruitment officer"
});