package com.company.HireNova.Service.Candidate;

import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.CandidateCV;
import com.company.HireNova.DTO.Candidate.CandidateCVDTO;
import com.company.HireNova.Repository.Candidate.CandidateCVRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CandidateCVService {

    private final CandidateCVRepository candidateCVRepository;
    private final CandidateRepository candidateRepository;

    private final Path uploadDirectory =
            Paths.get("uploads/cvs").toAbsolutePath().normalize();


    // =========================
    // UPLOAD / ADD CV
    // =========================
    public CandidateCVDTO uploadCV(
            String email,
            MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new RuntimeException("Please select a CV file");
        }

        String originalFileName = file.getOriginalFilename();

        if (originalFileName == null ||
                originalFileName.trim().isEmpty()) {

            throw new RuntimeException(
                    "Invalid file name"
            );
        }

        String fileName = originalFileName.toLowerCase();

        if (!(fileName.endsWith(".pdf") ||
                fileName.endsWith(".doc") ||
                fileName.endsWith(".docx"))) {

            throw new RuntimeException(
                    "Only PDF, DOC and DOCX files are allowed"
            );
        }

        // Maximum 5 MB
        if (file.getSize() > 5 * 1024 * 1024) {

            throw new RuntimeException(
                    "CV file size must be less than 5 MB"
            );
        }


        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"
                                ));


        try {

            // Create upload folder if it doesn't exist
            Files.createDirectories(uploadDirectory);

            /*
             * Generate unique file name
             * to avoid duplicate file names.
             */
            String extension = "";

            int lastDot =
                    originalFileName.lastIndexOf(".");

            if (lastDot > 0) {
                extension =
                        originalFileName.substring(lastDot);
            }

            String storedFileName =
                    UUID.randomUUID() + extension;


            Path filePath =
                    uploadDirectory.resolve(storedFileName)
                            .normalize();


            // Save actual file
            Files.copy(
                    file.getInputStream(),
                    filePath,
                    StandardCopyOption.REPLACE_EXISTING
            );


            // Check existing CV
            Optional<CandidateCV> existingCV =
                    candidateCVRepository
                            .findByCandidateCandidateId(
                                    candidate.getCandidateId()
                            );


            CandidateCV cv;

            if (existingCV.isPresent()) {

                cv = existingCV.get();

            } else {

                cv = new CandidateCV();

                cv.setCandidate(candidate);
            }


            cv.setFileName(originalFileName);

            /*
             * This URL will be used by employer
             * to view/download the CV.
             */
            cv.setFileUrl(
                    "/uploads/cvs/" + storedFileName
            );

            cv.setUploadedDate(
                    LocalDateTime.now().toString()
            );


            CandidateCV savedCV =
                    candidateCVRepository.save(cv);


            return convertToDTO(savedCV);


        } catch (IOException e) {

            throw new RuntimeException(
                    "Failed to upload CV",
                    e
            );
        }
    }


    // =========================
    // GET CV
    // =========================
    public CandidateCVDTO getCV(String email) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"
                                ));

        CandidateCV cv =
                candidateCVRepository
                        .findByCandidateCandidateId(
                                candidate.getCandidateId()
                        )
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "CV not found"
                                ));

        return convertToDTO(cv);
    }


    // =========================
    // UPDATE CV
    // =========================
    public CandidateCVDTO updateCV(
            String email,
            MultipartFile file) {

        // Upload method handles replacement
        return uploadCV(email, file);
    }


    // =========================
    // DELETE CV
    // =========================
    public void deleteCV(String email) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"
                                ));

        CandidateCV cv =
                candidateCVRepository
                        .findByCandidateCandidateId(
                                candidate.getCandidateId()
                        )
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "CV not found"
                                ));

        // Delete physical file
        try {

            String fileUrl = cv.getFileUrl();

            if (fileUrl != null &&
                    fileUrl.startsWith("/uploads/cvs/")) {

                String storedFileName =
                        fileUrl.substring(
                                "/uploads/cvs/".length()
                        );

                Path filePath =
                        uploadDirectory.resolve(
                                storedFileName
                        ).normalize();

                Files.deleteIfExists(filePath);
            }

        } catch (IOException e) {

            throw new RuntimeException(
                    "Failed to delete CV file",
                    e
            );
        }

        // Delete database record
        candidateCVRepository.delete(cv);
    }


    // =========================
    // ENTITY → DTO
    // =========================
    private CandidateCVDTO convertToDTO(
            CandidateCV cv) {

        CandidateCVDTO dto =
                new CandidateCVDTO();

        dto.setFileName(
                cv.getFileName()
        );

        dto.setFileUrl(
                cv.getFileUrl()
        );

        dto.setUploadedDate(
                cv.getUploadedDate()
        );

        return dto;
    }
}