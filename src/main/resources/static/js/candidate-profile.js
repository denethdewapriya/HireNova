/* =====================================================
   HIRENOVA — CANDIDATE PROFILE + CV
   Endpoints (unchanged):
     GET    /api/candidates/profile
     POST   /api/candidates/profile      (same field names as before)
     GET    /api/candidates/cv
     POST   /api/candidates/cv           multipart "file" (first upload)
     PUT    /api/candidates/cv           multipart "file" (replace)
     DELETE /api/candidates/cv
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, esc } = H;

    const TEXT_FIELDS = ["dateOfBirth", "gender", "address", "city", "province", "country",
                         "professionalSummary", "highestEducation", "workExperience"];

    const state = {
        profile: null,
        skills: [],
        saved: "",            // snapshot of the last saved form (for "unsaved changes")
        cv: undefined,        // undefined = loading, null = no CV
        cvError: "",
        pendingFile: null
    };

    const form = $("profile-form");


    // =====================================================
    // FORM ⇄ DATA
    // =====================================================

    function fillForm(p = {}) {
        TEXT_FIELDS.forEach(key => {
            const el = $(key);
            if (!el) return;
            let v = p?.[key] ?? "";
            if (key === "dateOfBirth") v = normaliseDate(v);
            el.value = v;
        });
        // Old data may have a gender value that isn't in the list
        const g = $("gender");
        if (p?.gender && ![...g.options].some(o => o.value === p.gender)) {
            g.insertAdjacentHTML("beforeend", `<option value="${esc(p.gender)}">${esc(p.gender)}</option>`);
            g.value = p.gender;
        }
        state.skills = H.parseSkills(p?.skills);
        renderSkills();
        updateCounters();
    }

    function normaliseDate(v) {
        if (Array.isArray(v)) return `${v[0]}-${String(v[1]).padStart(2, "0")}-${String(v[2]).padStart(2, "0")}`;
        return String(v || "").substring(0, 10);
    }

    // Same payload as the original page. Empty date/gender go as null
    // (safer for LocalDate / enum fields); other text fields as "".
    function collect() {
        const val = (id) => $(id).value.trim();
        return {
            dateOfBirth: val("dateOfBirth") || null,
            gender: val("gender") || null,
            address: val("address"),
            city: val("city"),
            province: val("province"),
            country: val("country"),
            professionalSummary: val("professionalSummary"),
            highestEducation: val("highestEducation"),
            skills: state.skills.join(", "),
            workExperience: val("workExperience")
        };
    }

    const snapshot = () => JSON.stringify(collect());


    // =====================================================
    // DIRTY STATE / COUNTERS / STRENGTH
    // =====================================================

    function updateDirty() {
        const dirty = state.saved !== "" && snapshot() !== state.saved;
        $("save-bar").classList.toggle("is-dirty", dirty);
        $("save-state").innerHTML = dirty
            ? `<i class="fa-solid fa-pen"></i> You have unsaved changes`
            : `<i class="fa-solid fa-circle-check"></i> All changes saved`;
        $("discard-btn").disabled = !dirty;
        return dirty;
    }

    function updateCounters() {
        $("summary-count").textContent = $("professionalSummary").value.length;
        $("experience-count").textContent = $("workExperience").value.length;
        $("skills-count").textContent = H.plural(state.skills.length, "skill");
    }

    function renderIdentity() {
        const name = H.displayName(state.profile);
        $("profile-name").textContent = name;
        $("profile-avatar").textContent = H.initialsFrom(name);
        $("profile-email").textContent = H.loginEmail || "";
    }

    function renderStrength() {
        // Use the live form values so the ring updates while typing
        const live = { ...(state.profile || {}), ...collect() };
        const { percent, items, missing } = H.profileCompleteness(live, state.cv === undefined ? undefined : Boolean(state.cv));
        const ring = $("strength-ring");
        ring.classList.toggle("is-good", percent >= 80);
        ring.querySelector(".ring-fill").style.strokeDasharray = `${percent} 100`;
        $("strength-value").textContent = `${percent}%`;
        $("strength-text").textContent = percent >= 100 ? "Your profile is complete ✓"
            : `${H.plural(missing.length, "item")} left to complete`;
        $("profile-checklist").innerHTML = items.map(i =>
            `<li class="${i.done ? "is-done" : ""}"><i class="fa-solid fa-check"></i>${esc(i.label)}</li>`).join("");
    }

    form.addEventListener("input", () => { updateCounters(); updateDirty(); renderStrength(); });
    form.addEventListener("change", () => { updateDirty(); renderStrength(); });

    window.addEventListener("beforeunload", e => {
        if (updateDirty()) { e.preventDefault(); e.returnValue = ""; }
    });


    // =====================================================
    // SKILLS TAG INPUT
    // =====================================================

    const skillsEntry = $("skills-entry");

    function renderSkills() {
        $("skills-tags").innerHTML = state.skills.map((s, i) => `
            <span class="tag"><span title="${esc(s)}">${esc(s)}</span>
                <button type="button" data-remove="${i}" aria-label="Remove ${esc(s)}"><i class="fa-solid fa-xmark"></i></button>
            </span>`).join("");
        $("skills").value = state.skills.join(", ");
        skillsEntry.placeholder = state.skills.length ? "Add another skill…" : "Type a skill and press Enter";
        updateCounters();
    }

    function addSkills(text) {
        const incoming = H.parseSkills(text);
        let added = false;
        incoming.forEach(s => {
            const clean = s.replace(/\s+/g, " ").slice(0, 60);
            if (clean && !state.skills.some(x => x.toLowerCase() === clean.toLowerCase())) {
                state.skills.push(clean);
                added = true;
            }
        });
        if (added) { renderSkills(); updateDirty(); renderStrength(); }
    }

    skillsEntry.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addSkills(skillsEntry.value);
            skillsEntry.value = "";
        } else if (e.key === "Backspace" && !skillsEntry.value && state.skills.length) {
            state.skills.pop();
            renderSkills(); updateDirty(); renderStrength();
        }
    });
    skillsEntry.addEventListener("paste", e => {
        const text = e.clipboardData?.getData("text") || "";
        if (/[,;\n]/.test(text)) { e.preventDefault(); addSkills(text); }
    });
    skillsEntry.addEventListener("blur", () => {
        if (skillsEntry.value.trim()) { addSkills(skillsEntry.value); skillsEntry.value = ""; }
    });
    $("skills-box").addEventListener("click", e => {
        const remove = e.target.closest("[data-remove]");
        if (remove) {
            state.skills.splice(Number(remove.dataset.remove), 1);
            renderSkills(); updateDirty(); renderStrength();
            skillsEntry.focus();
            return;
        }
        if (e.target === $("skills-box") || e.target === $("skills-tags")) skillsEntry.focus();
    });


    // =====================================================
    // LOAD / SAVE PROFILE
    // GET/POST /api/candidates/profile
    // =====================================================

    async function loadProfile() {
        const profile = await H.loadProfile(true);
        state.profile = profile;
        fillForm(profile || {});
        state.saved = snapshot();
        renderIdentity();
        renderStrength();
        updateDirty();
    }

    // ---- Validation rules (same as the backend: CandidateProfileDTO) ----
    HNV.attach(form, {
        dateOfBirth: HNV.birthDate(16, 70),
        address: HNV.length(0, 200, "Address"),
        city: HNV.length(0, 60, "City"),
        province: HNV.length(0, 60, "Province"),
        country: HNV.length(0, 60, "Country"),
        highestEducation: HNV.length(0, 150, "Highest education"),
        professionalSummary: HNV.length(0, 2000, "Professional summary"),
        workExperience: HNV.length(0, 4000, "Work experience")
    }, { skills: "skills-entry" });

    function extraValidation(input) {
        if (input.id === "dateOfBirth" && input.value) {
            const dob = H.parseDate(input.value);
            const today = new Date();
            if (dob > today) return "Date of birth can't be in the future.";
            const age = today.getFullYear() - dob.getFullYear() - (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
            if (age < 16) return "You must be at least 16 years old.";
            if (age > 100) return "Please check the year.";
        }
        return "";
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (skillsEntry.value.trim()) { addSkills(skillsEntry.value); skillsEntry.value = ""; }
        if (!H.validateForm(form, extraValidation)) {
            H.toast("Please fix the highlighted fields.", "error");
            return;
        }

        const payload = collect();
        const button = $("save-btn");
        H.setLoading(button, true, "Saving…");

        try {
            const result = await api("/candidates/profile", { method: "POST", body: payload });
            if (result && typeof result === "object" && !Array.isArray(result)) {
                state.profile = { ...(state.profile || {}), ...payload, ...result };
            } else {
                state.profile = { ...(state.profile || {}), ...payload };
            }
            H.setProfile(state.profile);
            state.saved = snapshot();
            renderIdentity();
            renderStrength();
            updateDirty();
            H.toast("Profile saved.");
        } catch (error) {
            HNV.showServerErrors(form, error);
            H.showError(error, "Failed to save profile.");
        } finally {
            H.setLoading(button, false);
        }
    });

    $("discard-btn").addEventListener("click", () => {
        H.clearFieldErrors(form);
        fillForm(state.profile || {});
        state.saved = snapshot();
        updateDirty();
        renderStrength();
        H.toast("Changes discarded.", "info");
    });


    // =====================================================
    // CV
    // =====================================================

    const cvInput = $("cv-file-input");
    const MAX_CV = 5 * 1024 * 1024;
    const CV_TYPES = ["application/pdf", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

    function fileIcon(name) {
        const n = String(name || "").toLowerCase();
        if (n.endsWith(".pdf")) return ["fa-file-pdf", "tone-red"];
        if (n.endsWith(".doc") || n.endsWith(".docx")) return ["fa-file-word", "tone-blue"];
        return ["fa-file-lines", "tone-gold"];
    }

    async function loadCV() {
        state.cv = undefined;
        renderCV();
        try {
            const cv = await api("/candidates/cv");
            state.cv = cv && typeof cv === "object" && (cv.cvId || cv.fileName || cv.fileUrl) ? cv : null;
            state.cvError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            state.cv = null;
            // 404 simply means "no CV yet"
            state.cvError = error.status === 404 || /not found/i.test(error.message) ? "" : error.message;
        }
        renderCV();
        renderStrength();
    }

    function renderCV() {
        const body = $("cv-body");

        if (state.cv === undefined) {
            body.innerHTML = H.skeleton(1);
            return;
        }

        if (!state.cv) {
            body.innerHTML = `
                ${state.cvError ? `<div class="alert alert-danger" style="margin-bottom:12px"><i class="fa-solid fa-triangle-exclamation"></i><span>${esc(state.cvError)}</span></div>` : ""}
                <div class="dropzone" id="cv-dropzone" role="button" tabindex="0" aria-label="Upload your CV">
                    <span class="empty-icon"><i class="fa-solid fa-cloud-arrow-up"></i></span>
                    <strong>Upload your CV</strong>
                    <span>Drag & drop a file here, or click to browse</span>
                </div>`;
            wireDropzone();
            return;
        }

        const cv = state.cv;
        const [icon, tone] = fileIcon(cv.fileName || cv.fileUrl);
        body.innerHTML = `
            <div class="file-row">
                <span class="file-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                <div class="file-meta">
                    <strong title="${esc(cv.fileName || "")}">${esc(cv.fileName || "Uploaded CV")}</strong>
                    <span>${cv.uploadedDate ? `Uploaded ${esc(H.formatDay(cv.uploadedDate))}` : "Uploaded"}</span>
                </div>
            </div>
            <div class="cv-actions">
                <button class="btn btn-light btn-sm" type="button" id="cv-view-btn" ${cv.fileUrl ? "" : "disabled"}><i class="fa-solid fa-eye"></i> View</button>
                <button class="btn btn-soft btn-sm" type="button" id="cv-replace-btn"><i class="fa-solid fa-arrows-rotate"></i> Replace</button>
                <button class="btn btn-danger-soft btn-sm" type="button" id="cv-delete-btn"><i class="fa-solid fa-trash"></i> Delete</button>
            </div>`;

        $("cv-view-btn").addEventListener("click", viewCV);
        $("cv-replace-btn").addEventListener("click", () => cvInput.click());
        $("cv-delete-btn").addEventListener("click", deleteCV);
    }

    function wireDropzone() {
        const zone = $("cv-dropzone");
        if (!zone) return;
        zone.addEventListener("click", () => cvInput.click());
        zone.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cvInput.click(); }
        });
        ["dragenter", "dragover"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add("is-over"); }));
        ["dragleave", "drop"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove("is-over"); }));
        zone.addEventListener("drop", e => {
            const file = e.dataTransfer?.files?.[0];
            if (file) chooseFile(file);
        });
    }

    function validateFile(file) {
        const name = file.name.toLowerCase();
        const okExt = [".pdf", ".doc", ".docx"].some(ext => name.endsWith(ext));
        if (!okExt && !CV_TYPES.includes(file.type)) return "Only PDF, DOC and DOCX files are allowed.";
        if (file.size > MAX_CV) return `This file is ${H.formatFileSize(file.size)}. The maximum size is 5 MB.`;
        if (file.size === 0) return "This file is empty.";
        return "";
    }

    function chooseFile(file) {
        const problem = validateFile(file);
        cvInput.value = "";
        if (problem) { H.toast(problem, "error"); return; }

        state.pendingFile = file;
        const [icon, tone] = fileIcon(file.name);
        $("cv-selected-icon").className = `file-icon ${tone}`;
        $("cv-selected-icon").innerHTML = `<i class="fa-solid ${icon}"></i>`;
        $("cv-selected-name").textContent = file.name;
        $("cv-selected-size").textContent = H.formatFileSize(file.size);
        const replacing = Boolean(state.cv);
        $("cv-modal-title").textContent = replacing ? "Replace CV" : "Upload CV";
        $("cv-replace-note").hidden = !replacing;
        $("cv-upload-btn").innerHTML = `<i class="fa-solid fa-upload"></i> ${replacing ? "Replace CV" : "Upload CV"}`;
        H.openLayer("cv-modal");
    }

    cvInput.addEventListener("change", e => {
        const file = e.target.files?.[0];
        if (file) chooseFile(file);
    });

    $("cv-modal").addEventListener("layer:close", () => { state.pendingFile = null; });

    // POST for the first upload, PUT to replace (same as the original page)
    $("cv-upload-btn").addEventListener("click", async () => {
        const file = state.pendingFile;
        if (!file) return;
        const replacing = Boolean(state.cv);
        const button = $("cv-upload-btn");
        H.setLoading(button, true, "Uploading…");

        try {
            const formData = new FormData();
            formData.append("file", file);
            await api("/candidates/cv", { method: replacing ? "PUT" : "POST", body: formData });
            H.closeLayer("cv-modal");
            H.toast(replacing ? "CV replaced." : "CV uploaded.");
            await loadCV();
        } catch (error) {
            H.showError(error, "Failed to upload CV.");
        } finally {
            H.setLoading(button, false);
        }
    });

    async function viewCV() {
        const url = H.fileUrl(state.cv?.fileUrl);
        if (!url) { H.toast("CV link is not available.", "error"); return; }
        // Open the tab first (popup blockers), then load the file with the login token
        const tab = window.open("", "_blank");
        try {
            const token = localStorage.getItem("hirenova_token");
            const res = await fetch(url, { headers: { "Authorization": `Bearer ${token}` } });
            if (!res.ok) throw new Error("Could not load the CV.");
            const blob = await res.blob();
            const blobUrl = URL.createObjectURL(blob);
            if (tab) tab.location.href = blobUrl; else window.location.href = blobUrl;
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        } catch (error) {
            if (tab) tab.close();
            H.showError(error, "Could not open your CV.");
        }
    }

    async function deleteCV() {
        const ok = await H.confirmDialog({
            title: "Delete your CV?",
            message: "Recruiters won't be able to see your CV until you upload a new one.",
            confirmText: "Delete CV"
        });
        if (!ok) return;

        const button = $("cv-delete-btn");
        H.setLoading(button, true, "Deleting…");
        try {
            await api("/candidates/cv", { method: "DELETE" });
            H.toast("CV deleted.");
            await loadCV();
        } catch (error) {
            H.showError(error, "Failed to delete CV.");
            H.setLoading(button, false);
        }
    }


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    renderIdentity();
    Promise.all([loadProfile(), loadCV()]).then(() => {
        if (window.location.hash === "#cv") {
            $("cv-card").scrollIntoView({ behavior: "smooth", block: "center" });
            history.replaceState(null, "", window.location.pathname);
        }
    });
});