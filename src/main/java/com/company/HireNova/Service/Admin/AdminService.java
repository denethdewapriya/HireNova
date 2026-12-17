package com.company.HireNova.Service.Admin;

import com.company.HireNova.DTO.Admin.*;
import com.company.HireNova.DTO.Employer.CompanyDocumentDTO;
import com.company.HireNova.DTO.Employer.CompanyProfileDTO;
import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.DTO.Interviewer.InterviewResponseDTO;
import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Entity.Admin.AdminType;
import com.company.HireNova.Entity.Admin.Industry;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Interviewer.Interview;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import com.company.HireNova.Repository.Admin.AdminRepository;
import com.company.HireNova.Repository.Admin.IndustryRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Candidate.JobApplicationRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Repository.Interviewer.InterviewRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import com.company.HireNova.Security.JwtUtil;
import com.company.HireNova.Service.Employer.CompanyDocumentService;
import com.company.HireNova.Service.Employer.CompanyProfileService;
import com.company.HireNova.Service.Interviewer.InterviewFeedbackService;
import com.company.HireNova.Service.Interviewer.InterviewService;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;


@Service
@RequiredArgsConstructor
public class AdminService {

    private final AdminRepository adminRepository;
    private final InterviewerRepository interviewerRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    private final CandidateRepository candidateRepository;
    private final EmployerRepository employerRepository;

    private final CompanyProfileService companyProfileService;
    private final CompanyDocumentService companyDocumentService;

    private final IndustryRepository industryRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final InterviewRepository interviewRepository;
    private final NotificationService notificationService;
    private final InterviewService interviewService;
    private final InterviewFeedbackService interviewFeedbackService;





    /** Returns the Sub Admin's industry id, or throws if the caller is not a Sub Admin. */
    private Long requireSubAdminIndustryId(Authentication authentication) {
        Admin admin = currentAdmin(authentication);
        if (admin.getAdminType() != AdminType.SUB_ADMIN) {
            throw new RuntimeException("Only a Sub Admin can do this");
        }
        return subAdminIndustryId(admin);
    }

    private Long subAdminIndustryId(Admin admin) {
        if (admin.getIndustry() == null) {
            throw new RuntimeException("Sub Admin is not assigned to an industry");
        }
        return admin.getIndustry().getIndustryId();
    }

    private void checkSameIndustry(Long adminIndustryId, Industry industry, String what) {
        if (industry == null) {
            throw new RuntimeException(what + " is not assigned to an industry");
        }
        if (!adminIndustryId.equals(industry.getIndustryId())) {
            throw new RuntimeException("You are not authorized to access this " + what);
        }
    }


    // =====================================================
    // ADMIN LOGIN
    // =====================================================

    public AdminLoginResponseDTO login(AdminLoginDTO dto) {

        Admin admin = adminRepository.findByEmail(dto.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));

        if (!admin.isActive()) {
            throw new RuntimeException("Admin account is inactive");
        }

        if (!passwordEncoder.matches(dto.getPassword(), admin.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        String role;
        if (admin.getAdminType() == AdminType.MAIN_ADMIN) {
            role = "MAIN_ADMIN";
        } else if (admin.getAdminType() == AdminType.SUB_ADMIN) {
            role = "SUB_ADMIN";
        } else {
            throw new RuntimeException("Invalid admin type");
        }

        String token = jwtUtil.generateToken(admin.getEmail(), role);

        return new AdminLoginResponseDTO("Admin login successful", token, role);
    }


    // =====================================================
    // SUB ADMINS  (MAIN ADMIN ONLY)
    // =====================================================

    public AdminSubAdminResponseDTO createSubAdmin(AdminCreateSubAdminDTO dto) {

        if (adminRepository.findByEmail(dto.getEmail().trim()).isPresent()) {
            throw new RuntimeException("Admin email already exists");
        }

        Industry industry = activeIndustry(dto.getIndustryId());

        Admin subAdmin = new Admin();
        subAdmin.setFirstName(dto.getFirstName().trim());
        subAdmin.setLastName(dto.getLastName().trim());
        subAdmin.setEmail(dto.getEmail().trim());
        subAdmin.setPassword(passwordEncoder.encode(dto.getPassword()));
        subAdmin.setActive(true);
        subAdmin.setAdminType(AdminType.SUB_ADMIN);
        subAdmin.setIndustry(industry);

        return mapSubAdmin(adminRepository.save(subAdmin));
    }

    public List<AdminSubAdminResponseDTO> getAllSubAdmins() {
        return adminRepository.findByAdminType(AdminType.SUB_ADMIN)
                .stream().map(this::mapSubAdmin).toList();
    }

    public List<AdminSubAdminResponseDTO> getSubAdminsByIndustry(Long industryId) {
        return adminRepository
                .findByAdminTypeAndIndustry_IndustryId(AdminType.SUB_ADMIN, industryId)
                .stream().map(this::mapSubAdmin).toList();
    }

    public AdminSubAdminResponseDTO updateSubAdmin(Long id, AdminUpdateSubAdminDTO dto) {

        Admin subAdmin = findSubAdmin(id);

        if (dto.getFirstName() != null && !dto.getFirstName().isBlank()) {
            subAdmin.setFirstName(dto.getFirstName().trim());
        }
        if (dto.getLastName() != null && !dto.getLastName().isBlank()) {
            subAdmin.setLastName(dto.getLastName().trim());
        }
        if (dto.getIndustryId() != null) {
            subAdmin.setIndustry(activeIndustry(dto.getIndustryId()));
        }

        return mapSubAdmin(adminRepository.save(subAdmin));
    }

    public AdminSubAdminResponseDTO setSubAdminActive(Long id, boolean active) {
        Admin subAdmin = findSubAdmin(id);
        subAdmin.setActive(active);
        return mapSubAdmin(adminRepository.save(subAdmin));
    }


    public String deleteSubAdmin(Long id) {
        Admin subAdmin = findSubAdmin(id);

        notificationService.deleteAllForRecipient(RecipientType.ADMIN, id);
        adminRepository.delete(subAdmin);

        return "Sub Admin deleted successfully";
    }

    private Admin findSubAdmin(Long id) {
        Admin admin = adminRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Sub Admin not found"));
        if (admin.getAdminType() != AdminType.SUB_ADMIN) {
            throw new RuntimeException("Only Sub Admin accounts can be changed here");
        }
        return admin;
    }

    private Industry activeIndustry(Long industryId) {
        if (industryId == null) {
            throw new RuntimeException("Industry is required");
        }
        Industry industry = industryRepository.findById(industryId)
                .orElseThrow(() -> new RuntimeException("Industry not found"));
        if (!industry.isActive()) {
            throw new RuntimeException("Selected industry is inactive");
        }
        return industry;
    }

    private AdminSubAdminResponseDTO mapSubAdmin(Admin admin) {
        Industry industry = admin.getIndustry();
        return new AdminSubAdminResponseDTO(
                admin.getAdminId(),
                admin.getFirstName(),
                admin.getLastName(),
                admin.getEmail(),
                admin.isActive(),
                industry != null ? industry.getIndustryId() : null,
                industry != null ? industry.getIndustryName() : null
        );
    }


    // =====================================================
    // RECRUITMENT OFFICERS
    // View: MAIN (all) + SUB (own industry)
    // Create / edit / deactivate / reactivate: SUB ADMIN ONLY
    // =====================================================

    public List<AdminStaffResponseDTO> getRecruitmentOfficersForAdmin(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        List<RecruitmentOfficer> officers = isMainAdmin(admin)
                ? recruitmentOfficerRepository.findAll()
                : recruitmentOfficerRepository.findByIndustry_IndustryId(subAdminIndustryId(admin));

        return officers.stream().map(this::mapOfficer).toList();
    }

    public AdminStaffResponseDTO getRecruitmentOfficerById(Long id, Authentication authentication) {
        return mapOfficer(findOfficerForAdmin(id, currentAdmin(authentication)));
    }

    public AdminStaffResponseDTO createRecruitmentOfficer(AdminCreateStaffDTO dto, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        Industry industry = activeIndustry(industryId);

        String email = dto.getEmail().trim();
        if (recruitmentOfficerRepository.existsByEmail(email)) {
            throw new RuntimeException("A Recruitment Officer with this email already exists");
        }

        RecruitmentOfficer officer = new RecruitmentOfficer();
        officer.setFirstName(dto.getFirstName().trim());
        officer.setLastName(dto.getLastName().trim());
        officer.setEmail(email);
        officer.setPassword(passwordEncoder.encode(dto.getPassword()));
        officer.setContactNumber(dto.getContactNumber());
        officer.setActive(true);
        officer.setIndustry(industry);

        return mapOfficer(recruitmentOfficerRepository.save(officer));
    }

    public AdminStaffResponseDTO updateRecruitmentOfficer(Long id, AdminUpdateStaffDTO dto, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        RecruitmentOfficer officer = recruitmentOfficerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Recruitment Officer not found"));
        checkSameIndustry(industryId, officer.getIndustry(), "Recruitment Officer");

        if (dto.getFirstName() != null && !dto.getFirstName().isBlank()) officer.setFirstName(dto.getFirstName().trim());
        if (dto.getLastName() != null && !dto.getLastName().isBlank()) officer.setLastName(dto.getLastName().trim());
        if (dto.getContactNumber() != null) officer.setContactNumber(dto.getContactNumber().trim());

        return mapOfficer(recruitmentOfficerRepository.save(officer));
    }

    public AdminStaffResponseDTO setRecruitmentOfficerActive(Long id, boolean active, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        RecruitmentOfficer officer = recruitmentOfficerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Recruitment Officer not found"));
        checkSameIndustry(industryId, officer.getIndustry(), "Recruitment Officer");

        officer.setActive(active);
        return mapOfficer(recruitmentOfficerRepository.save(officer));
    }

    // Permanent delete: SUB ADMIN ONLY, own industry only
    public String deleteRecruitmentOfficer(Long id, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        RecruitmentOfficer officer = recruitmentOfficerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Recruitment Officer not found"));
        checkSameIndustry(industryId, officer.getIndustry(), "Recruitment Officer");

        notificationService.deleteAllForRecipient(RecipientType.RECRUITMENT_OFFICER, id);
        recruitmentOfficerRepository.delete(officer);

        return "Recruitment Officer deleted successfully";
    }

    private RecruitmentOfficer findOfficerForAdmin(Long id, Admin admin) {
        RecruitmentOfficer officer = recruitmentOfficerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Recruitment Officer not found"));
        if (!isMainAdmin(admin)) {
            checkSameIndustry(subAdminIndustryId(admin), officer.getIndustry(), "Recruitment Officer");
        }
        return officer;
    }

    private AdminStaffResponseDTO mapOfficer(RecruitmentOfficer officer) {
        Industry industry = officer.getIndustry();
        return new AdminStaffResponseDTO(
                officer.getOfficerId(),
                officer.getFirstName(),
                officer.getLastName(),
                officer.getEmail(),
                officer.getContactNumber(),
                officer.isActive(),
                industry != null ? industry.getIndustryId() : null,
                industry != null ? industry.getIndustryName() : null
        );
    }


    // =====================================================
    // INTERVIEWERS
    // View: MAIN (all) + SUB (own industry)
    // Create / edit / deactivate / reactivate: SUB ADMIN ONLY
    // =====================================================

    public List<AdminStaffResponseDTO> getInterviewersForAdmin(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        List<Interviewer> interviewers = isMainAdmin(admin)
                ? interviewerRepository.findAll()
                : interviewerRepository.findByIndustry_IndustryId(subAdminIndustryId(admin));

        return interviewers.stream().map(this::mapInterviewer).toList();
    }

    public AdminStaffResponseDTO getInterviewerById(Long id, Authentication authentication) {
        return mapInterviewer(findInterviewerForAdmin(id, currentAdmin(authentication)));
    }

    public AdminStaffResponseDTO createInterviewer(AdminCreateStaffDTO dto, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        Industry industry = activeIndustry(industryId);

        String email = dto.getEmail().trim();
        if (interviewerRepository.existsByEmail(email)) {
            throw new RuntimeException("An Interviewer with this email already exists");
        }

        Interviewer interviewer = new Interviewer();
        interviewer.setFirstName(dto.getFirstName().trim());
        interviewer.setLastName(dto.getLastName().trim());
        interviewer.setEmail(email);
        interviewer.setPassword(passwordEncoder.encode(dto.getPassword()));
        interviewer.setContactNumber(dto.getContactNumber());
        interviewer.setActive(true);
        interviewer.setIndustry(industry);

        return mapInterviewer(interviewerRepository.save(interviewer));
    }

    public AdminStaffResponseDTO updateInterviewer(Long id, AdminUpdateStaffDTO dto, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        Interviewer interviewer = interviewerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Interviewer not found"));
        checkSameIndustry(industryId, interviewer.getIndustry(), "Interviewer");

        if (dto.getFirstName() != null && !dto.getFirstName().isBlank()) interviewer.setFirstName(dto.getFirstName().trim());
        if (dto.getLastName() != null && !dto.getLastName().isBlank()) interviewer.setLastName(dto.getLastName().trim());
        if (dto.getContactNumber() != null) interviewer.setContactNumber(dto.getContactNumber().trim());

        return mapInterviewer(interviewerRepository.save(interviewer));
    }

    public AdminStaffResponseDTO setInterviewerActive(Long id, boolean active, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        Interviewer interviewer = interviewerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Interviewer not found"));
        checkSameIndustry(industryId, interviewer.getIndustry(), "Interviewer");

        interviewer.setActive(active);
        return mapInterviewer(interviewerRepository.save(interviewer));
    }

    // Permanent delete: SUB ADMIN ONLY, own industry only.
    // An interviewer who has interviews is kept (deactivate instead) so interview history stays complete.
    public String deleteInterviewer(Long id, Authentication authentication) {

        Long industryId = requireSubAdminIndustryId(authentication);
        Interviewer interviewer = interviewerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Interviewer not found"));
        checkSameIndustry(industryId, interviewer.getIndustry(), "Interviewer");

        if (!interviewRepository.findByInterviewerInterviewerId(id).isEmpty()) {
            throw new RuntimeException(
                    "This interviewer has interviews and cannot be deleted. Deactivate the account instead.");
        }

        notificationService.deleteAllForRecipient(RecipientType.INTERVIEWER, id);
        interviewerRepository.delete(interviewer);

        return "Interviewer deleted successfully";
    }

    private Interviewer findInterviewerForAdmin(Long id, Admin admin) {
        Interviewer interviewer = interviewerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Interviewer not found"));
        if (!isMainAdmin(admin)) {
            checkSameIndustry(subAdminIndustryId(admin), interviewer.getIndustry(), "Interviewer");
        }
        return interviewer;
    }

    private AdminStaffResponseDTO mapInterviewer(Interviewer interviewer) {
        Industry industry = interviewer.getIndustry();
        return new AdminStaffResponseDTO(
                interviewer.getInterviewerId(),
                interviewer.getFirstName(),
                interviewer.getLastName(),
                interviewer.getEmail(),
                interviewer.getContactNumber(),
                interviewer.isActive(),
                industry != null ? industry.getIndustryId() : null,
                industry != null ? industry.getIndustryName() : null
        );
    }


    // =====================================================
    // ADMIN PROFILE
    // =====================================================

    public Map<String, Object> getAdminProfile(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        Map<String, Object> profile = new HashMap<>();
        profile.put("adminId", admin.getAdminId());
        profile.put("firstName", admin.getFirstName());
        profile.put("lastName", admin.getLastName());
        profile.put("email", admin.getEmail());
        profile.put("adminType", admin.getAdminType());

        if (admin.getIndustry() != null) {
            Map<String, Object> industry = new HashMap<>();
            industry.put("industryId", admin.getIndustry().getIndustryId());
            industry.put("industryName", admin.getIndustry().getIndustryName());
            industry.put("description", admin.getIndustry().getDescription());
            industry.put("active", admin.getIndustry().isActive());
            profile.put("industry", industry);
        } else {
            profile.put("industry", null);
        }

        return profile;
    }


    // =====================================================
    // RECRUITMENT REQUESTS (read-only)
    // MAIN -> ALL, SUB -> OWN INDUSTRY
    // =====================================================

    public List<AdminRecruitmentRequestResponseDTO> getRecruitmentRequestsForAdmin(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        List<RecruitmentRequest> requests = isMainAdmin(admin)
                ? recruitmentRequestRepository.findAll()
                : recruitmentRequestRepository.findByIndustry_IndustryId(subAdminIndustryId(admin));

        // cache company names so each employer's profile is looked up once
        Map<Long, String> companyNames = new HashMap<>();
        return requests.stream().map(r -> mapRequest(r, companyNames)).toList();
    }

    private AdminRecruitmentRequestResponseDTO mapRequest(RecruitmentRequest r, Map<Long, String> companyNames) {

        Employer employer = r.getEmployer();
        Long employerId = employer != null ? employer.getEmployerId() : null;

        String companyName = null;
        if (employerId != null) {
            companyName = companyNames.computeIfAbsent(employerId, id -> {
                try {
                    CompanyProfileDTO profile = companyProfileService.getProfileByEmployerId(id);
                    return profile != null && profile.getCompanyName() != null ? profile.getCompanyName() : "";
                } catch (RuntimeException e) {
                    return "";   // employer has no company profile yet
                }
            });
            if (companyName.isEmpty()) companyName = employer.getEmail();
        }

        Industry industry = r.getIndustry();

        return new AdminRecruitmentRequestResponseDTO(
                r.getRequestId(),
                r.getJobTitle(),
                employerId,
                companyName,
                industry != null ? industry.getIndustryId() : null,
                industry != null ? industry.getIndustryName() : null,
                str(r.getNumberOfVacancies()),
                str(r.getEmploymentType()),
                r.getLocation(),
                r.getExperienceRequired(),
                r.getSalaryRange(),
                str(r.getRequiredSkills()),
                r.getJobDescription(),
                str(r.getApplicationDeadline()),
                str(r.getStatus())
        );
    }

    private static String str(Object value) {
        return value == null ? null : String.valueOf(value);
    }


    // =====================================================
    // INTERVIEWS
    // MAIN -> ALL, SUB -> OWN INDUSTRY
    // =====================================================

    private Long interviewIndustryId(Interview interview) {
        if (interview.getJobApplication() == null
                || interview.getJobApplication().getRecruitmentRequest() == null
                || interview.getJobApplication().getRecruitmentRequest().getIndustry() == null) {
            return null;
        }
        return interview.getJobApplication().getRecruitmentRequest().getIndustry().getIndustryId();
    }

    private void checkInterviewAccess(Admin admin, Interview interview) {
        if (isMainAdmin(admin)) return;
        Long adminIndustryId = subAdminIndustryId(admin);
        Long interviewIndustryId = interviewIndustryId(interview);
        if (interviewIndustryId == null) {
            throw new RuntimeException("Interview is not assigned to an industry");
        }
        if (!adminIndustryId.equals(interviewIndustryId)) {
            throw new RuntimeException("You are not authorized to access this interview");
        }
    }

    public List<InterviewResponseDTO> getInterviewsForAdmin(Authentication authentication) {

        Admin admin = currentAdmin(authentication);
        final Long industryId = isMainAdmin(admin) ? null : subAdminIndustryId(admin);

        return interviewRepository.findAll().stream()
                .filter(interview -> industryId == null || industryId.equals(interviewIndustryId(interview)))
                .map(this::mapInterview)
                .toList();
    }

    public InterviewResponseDTO getInterviewByIdForAdmin(Long id, Authentication authentication) {

        Admin admin = currentAdmin(authentication);
        Interview interview = interviewRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Interview not found"));
        checkInterviewAccess(admin, interview);
        return mapInterview(interview);
    }

    public InterviewResponseDTO cancelInterviewForAdmin(Long interviewId, Authentication authentication) {

        Admin admin = currentAdmin(authentication);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new RuntimeException("Interview not found"));
        checkInterviewAccess(admin, interview);

        return interviewService.cancelInterviewByAdmin(interviewId, 1L);
    }

    private InterviewResponseDTO mapInterview(Interview interview) {

        JobApplication application = interview.getJobApplication();
        Interviewer interviewer = interview.getInterviewer();

        String candidateName = application.getCandidate().getFirstName()
                + " " + application.getCandidate().getLastName();

        return new InterviewResponseDTO(
                interview.getInterviewId(),
                application.getApplicationId(),
                interviewer.getInterviewerId(),
                interviewer.getFirstName() + " " + interviewer.getLastName(),
                application.getCandidate().getCandidateId(),
                candidateName,
                application.getCandidate().getEmail(),
                application.getRecruitmentRequest().getJobTitle(),
                interview.getInterviewDateTime(),
                interview.getInterviewType(),
                interview.getMeetingLink(),
                interview.getLocation(),
                interview.getStatus()
        );
    }


    // =====================================================
    // INTERVIEW FEEDBACK (read-only)
    // MAIN -> ALL, SUB -> feedback of OWN INDUSTRY interviews
    // =====================================================

    public List<InterviewFeedbackResponseDTO> getFeedbackForAdmin(Authentication authentication) {

        Admin admin = currentAdmin(authentication);
        List<InterviewFeedbackResponseDTO> all = interviewFeedbackService.getAllFeedback();

        if (isMainAdmin(admin)) {
            return all;
        }

        Set<Long> interviewIds = getInterviewsForAdmin(authentication).stream()
                .map(InterviewResponseDTO::getInterviewId)
                .collect(Collectors.toSet());

        return all.stream()
                .filter(feedback -> interviewIds.contains(feedback.getInterviewId()))
                .toList();
    }

    public InterviewFeedbackResponseDTO getFeedbackByIdForAdmin(Long id, Authentication authentication) {

        InterviewFeedbackResponseDTO feedback = interviewFeedbackService.getFeedbackByIdForAdmin(id);
        Admin admin = currentAdmin(authentication);

        if (!isMainAdmin(admin)) {
            // throws if the interview belongs to another industry
            getInterviewByIdForAdmin(feedback.getInterviewId(), authentication);
        }
        return feedback;
    }


    // =====================================================
    // ADMIN NOTIFICATIONS
    // =====================================================

    public List<com.company.HireNova.DTO.Notification.NotificationResponseDTO>
    getAdminNotifications(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        return notificationService.getMyNotifications(
                authentication.getName(),
                RecipientType.ADMIN,
                admin.getAdminId()
        );
    }


    // =====================================================
    // CANDIDATES
    // View: MAIN (all) + SUB (own industry)
    // Deactivate / reactivate: MAIN ADMIN ONLY
    // (create / edit / delete removed)
    // =====================================================

    public List<AdminCandidateResponseDTO> getAllCandidates(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        List<Candidate> candidates = isMainAdmin(admin)
                ? candidateRepository.findAll()
                : candidateRepository.findByIndustryId(subAdminIndustryId(admin));

        return candidates.stream().map(this::mapCandidate).toList();
    }

    public AdminCandidateResponseDTO getCandidateById(Long id, Authentication authentication) {

        Candidate candidate = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));

        Admin admin = currentAdmin(authentication);

        if (!isMainAdmin(admin)) {
            Long industryId = subAdminIndustryId(admin);

            boolean inIndustryList = candidateRepository.findByIndustryId(industryId).stream()
                    .anyMatch(c -> c.getCandidateId().equals(id));

            boolean appliedInIndustry = jobApplicationRepository.findByIndustryId(industryId).stream()
                    .anyMatch(application -> application.getCandidate().getCandidateId().equals(id));

            if (!inIndustryList && !appliedInIndustry) {
                throw new RuntimeException("You are not authorized to access this Candidate");
            }
        }

        return mapCandidate(candidate);
    }

    public String deactivateCandidate(Long id, Authentication authentication) {
        requireMainAdmin(authentication);
        Candidate candidate = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));
        candidate.setActive(false);
        candidateRepository.save(candidate);
        return "Candidate deactivated successfully";
    }

    public String reactivateCandidate(Long id, Authentication authentication) {
        requireMainAdmin(authentication);
        Candidate candidate = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));
        candidate.setActive(true);
        candidateRepository.save(candidate);
        return "Candidate reactivated successfully";
    }

    private AdminCandidateResponseDTO mapCandidate(Candidate candidate) {
        return new AdminCandidateResponseDTO(
                candidate.getCandidateId(),
                candidate.getFirstName(),
                candidate.getLastName(),
                candidate.getEmail(),
                candidate.getContactNumber(),
                candidate.getNic(),
                candidate.isEmailVerified(),
                candidate.isActive()
        );
    }


    // =====================================================
    // EMPLOYERS
    // View: MAIN (all) + SUB (own industry)
    // Deactivate / reactivate: MAIN ADMIN ONLY
    // (create / edit / delete removed)
    // =====================================================

    public List<AdminEmployerResponseDTO> getAllEmployers(Authentication authentication) {

        Admin admin = currentAdmin(authentication);

        List<Employer> employers = isMainAdmin(admin)
                ? employerRepository.findAll()
                : employerRepository.findByIndustryId(subAdminIndustryId(admin));

        return employers.stream().map(this::mapEmployer).toList();
    }

    public AdminEmployerResponseDTO getEmployerById(Long id, Authentication authentication) {
        return mapEmployer(findEmployerForAdmin(id, authentication));
    }

    private Employer findEmployerForAdmin(Long id, Authentication authentication) {

        Employer employer = employerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Employer not found"));

        Admin admin = currentAdmin(authentication);

        if (!isMainAdmin(admin)) {
            boolean belongsToIndustry = employerRepository.findByIndustryId(subAdminIndustryId(admin))
                    .stream()
                    .anyMatch(e -> e.getEmployerId().equals(id));
            if (!belongsToIndustry) {
                throw new RuntimeException("You are not authorized to access this Employer");
            }
        }
        return employer;
    }

    public String deactivateEmployer(Long id, Authentication authentication) {
        requireMainAdmin(authentication);
        Employer employer = employerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Employer not found"));
        employer.setActive(false);
        employerRepository.save(employer);
        return "Employer deactivated successfully";
    }

    public String reactivateEmployer(Long id, Authentication authentication) {
        requireMainAdmin(authentication);
        Employer employer = employerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Employer not found"));
        employer.setActive(true);
        employerRepository.save(employer);
        return "Employer reactivated successfully";
    }

    // Company profile + documents are READ-ONLY for admins
    public CompanyProfileDTO getEmployerProfile(Long employerId, Authentication authentication) {
        findEmployerForAdmin(employerId, authentication);
        return companyProfileService.getProfileByEmployerId(employerId);
    }

    public List<CompanyDocumentDTO> getEmployerDocuments(Long employerId, Authentication authentication) {
        findEmployerForAdmin(employerId, authentication);
        return companyDocumentService.getDocumentsByEmployerId(employerId);
    }

    private AdminEmployerResponseDTO mapEmployer(Employer employer) {

        String companyName = null;
        try {
            CompanyProfileDTO profile = companyProfileService.getProfileByEmployerId(employer.getEmployerId());
            if (profile != null) {
                companyName = profile.getCompanyName();
            }
        } catch (RuntimeException ignored) {
            // employer has not created a company profile yet
        }

        return new AdminEmployerResponseDTO(
                employer.getEmployerId(),
                employer.getEmail(),
                employer.getContactNumber(),
                companyName,
                employer.isActive()
        );
    }



    // HELPERS — who is calling?

    private Admin currentAdmin(Authentication authentication) {
        return adminRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Admin not found"));
    }

    private boolean isMainAdmin(Admin admin) {
        return admin.getAdminType() == AdminType.MAIN_ADMIN;
    }

    private Admin requireMainAdmin(Authentication authentication) {
        Admin admin = currentAdmin(authentication);
        if (!isMainAdmin(admin)) {
            throw new RuntimeException("Only the Main Admin can do this");
        }
        return admin;
    }
}