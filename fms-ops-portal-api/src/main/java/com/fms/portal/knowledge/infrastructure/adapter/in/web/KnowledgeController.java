package com.fms.portal.knowledge.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.knowledge.application.service.KnowledgeService;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.shared.infrastructure.files.LocalFileStorageAdapter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/knowledge/docs")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;
    private final LocalFileStorageAdapter fileStorage;

    public KnowledgeController(KnowledgeService knowledgeService, LocalFileStorageAdapter fileStorage) {
        this.knowledgeService = knowledgeService;
        this.fileStorage = fileStorage;
    }

    public record CreateDocRequest(
            String areaCode,
            @NotBlank String category,
            @NotBlank String title,
            String summary,
            String fileType,
            String fileName,
            String version,
            boolean essential,
            boolean pinned,
            List<String> sections
    ) {}

    @GetMapping
    public Map<String, List<KnowledgeService.KnowledgeDocView>> listAll() {
        return Map.of("docs", knowledgeService.listAll());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public KnowledgeService.KnowledgeDocView create(
            Authentication authentication,
            @Valid @RequestBody CreateDocRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return knowledgeService.create(
                actor, req.areaCode(), req.category(), req.title(), req.summary(),
                req.fileType(), req.fileName(), req.version(), req.essential(), req.pinned(), req.sections()
        );
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public KnowledgeService.KnowledgeDocView upload(
            Authentication authentication,
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam("category") String category,
            @RequestParam(value = "summary", defaultValue = "") String summary,
            @RequestParam(value = "version", defaultValue = "v1.0") String version,
            @RequestParam(value = "essential", defaultValue = "false") boolean essential,
            @RequestParam(value = "pinned", defaultValue = "false") boolean pinned
    ) {
        if (file.isEmpty()) {
            throw DomainException.badRequest("EMPTY_FILE", "Debes adjuntar un archivo.");
        }
        Member actor = (Member) authentication.getPrincipal();
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "documento.pdf";
        String fileType = inferFileType(fileName);

        KnowledgeService.KnowledgeDocView created = knowledgeService.create(
                actor, null, category, title, summary, fileType, fileName, version, essential, pinned,
                List.of("1. Objetivo y alcance", "2. Procedimiento operativo", "3. Referencias")
        );

        try {
            fileStorage.save("knowledge", created.id(), fileName, file.getBytes());
        } catch (IOException e) {
            throw DomainException.badRequest("FILE_SAVE_ERROR", "No se pudo guardar el archivo adjunto.");
        }
        return created;
    }

    @GetMapping("/{docId}/download")
    public ResponseEntity<byte[]> download(@PathVariable UUID docId) {
        KnowledgeService.KnowledgeDocView doc = knowledgeService.listAll().stream()
                .filter(d -> d.id().equals(docId))
                .findFirst()
                .orElseThrow(() -> DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado."));
        byte[] bytes = fileStorage.loadByPrefix("knowledge", docId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + doc.fileName() + "\"")
                .body(bytes);
    }

    @PatchMapping("/{docId}/pin")
    public KnowledgeService.KnowledgeDocView togglePin(@PathVariable UUID docId) {
        return knowledgeService.togglePin(docId);
    }

    @PutMapping("/{docId}")
    public KnowledgeService.KnowledgeDocView update(
            @PathVariable UUID docId,
            @Valid @RequestBody CreateDocRequest req
    ) {
        return knowledgeService.update(
                docId, req.areaCode(), req.category(), req.title(), req.summary(),
                req.version(), req.essential(), req.pinned(), req.sections()
        );
    }

    @DeleteMapping("/{docId}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public Map<String, Boolean> delete(@PathVariable UUID docId) {
        knowledgeService.delete(docId);
        fileStorage.deleteByPrefix("knowledge", docId);
        return Map.of("ok", true);
    }

    private String inferFileType(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf")) return "PDF";
        if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "DOCX";
        if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "XLSX";
        if (lower.endsWith(".md")) return "Guía rápida";
        return "Archivo";
    }
}
