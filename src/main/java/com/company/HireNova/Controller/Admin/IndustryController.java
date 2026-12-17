package com.company.HireNova.Controller.Admin;

import jakarta.validation.Valid;

import com.company.HireNova.DTO.Admin.IndustryRequestDTO;

import com.company.HireNova.Entity.Admin.Industry;
import com.company.HireNova.Service.Admin.IndustryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/industries")
@RequiredArgsConstructor
public class IndustryController {

    private final IndustryService industryService;


    // CREATE INDUSTRY
    @PostMapping
    public ResponseEntity<Industry> createIndustry(@Valid @RequestBody IndustryRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(industryService.createIndustry(toIndustry(dto)));
    }


    // GET ALL INDUSTRIES
    @GetMapping
    public ResponseEntity<List<Industry>> getAllIndustries() {
        return ResponseEntity.ok(industryService.getAllIndustries());
    }


    // GET ACTIVE INDUSTRIES
    @GetMapping("/active")
    public ResponseEntity<List<Industry>> getActiveIndustries() {
        return ResponseEntity.ok(industryService.getActiveIndustries());
    }


    // GET INDUSTRY BY ID
    @GetMapping("/{id}")
    public ResponseEntity<Industry> getIndustryById(@PathVariable Long id) {
        return ResponseEntity.ok(industryService.getIndustryById(id));
    }


    // UPDATE INDUSTRY
    @PutMapping("/{id}")
    public ResponseEntity<Industry> updateIndustry(@PathVariable Long id, @Valid @RequestBody IndustryRequestDTO dto) {
        return ResponseEntity.ok(industryService.updateIndustry(id, toIndustry(dto)));
    }


    // DEACTIVATE INDUSTRY
    @PutMapping("/{id}/deactivate")
    public ResponseEntity<Industry> deactivateIndustry(@PathVariable Long id) {
        return ResponseEntity.ok(industryService.deactivateIndustry(id));
    }


    // ACTIVATE INDUSTRY
    @PutMapping("/{id}/activate")
    public ResponseEntity<Industry> activateIndustry(@PathVariable Long id) {
        return ResponseEntity.ok(industryService.activateIndustry(id));
    }


    // DELETE INDUSTRY
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteIndustry(@PathVariable Long id) {
        industryService.deleteIndustry(id);
        return ResponseEntity.ok(Map.of("message", "Industry deleted successfully"));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, String>> handleRuntime(RuntimeException e) {
        String message = e.getMessage() == null ? "Request failed" : e.getMessage();
        HttpStatus status = "Industry not found".equals(message) ? HttpStatus.NOT_FOUND : HttpStatus.BAD_REQUEST;
        return ResponseEntity.status(status).body(Map.of("message", message));
    }

    // Copies only the fields an admin may set (before, the whole entity was bound,
    // so a request could also send industryId / active)
    private Industry toIndustry(IndustryRequestDTO dto) {
        Industry industry = new Industry();
        industry.setIndustryName(dto.getIndustryName().trim());
        industry.setDescription(dto.getDescription() == null ? null : dto.getDescription().trim());
        return industry;
    }

}