package com.fms.portal.shared.infrastructure.files;

import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.shared.domain.port.out.FileStoragePort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

@Component
public class LocalFileStorageAdapter implements FileStoragePort {

    private final Path rootDir;

    public LocalFileStorageAdapter(@Value("${fms.storage.local-dir:./storage}") String localDir) {
        this.rootDir = Path.of(localDir).toAbsolutePath().normalize();
    }

    public String save(String folder, UUID entityId, String originalFileName, byte[] bytes) {
        try {
            Path dir = rootDir.resolve(folder).normalize();
            Files.createDirectories(dir);
            String safeName = sanitize(originalFileName);
            Path target = dir.resolve(entityId + "_" + safeName).normalize();
            if (!target.startsWith(dir)) {
                throw DomainException.badRequest("INVALID_FILE_NAME", "Nombre de archivo invalido.");
            }
            Files.write(target, bytes);
            return folder + "/" + entityId + "_" + safeName;
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo guardar el archivo en disco", e);
        }
    }

    public byte[] loadByPrefix(String folder, UUID entityId) {
        try {
            Path dir = rootDir.resolve(folder).normalize();
            if (!Files.exists(dir)) {
                throw DomainException.notFound("FILE_NOT_FOUND", "El archivo adjunto no existe.");
            }
            String prefix = entityId.toString() + "_";
            try (var stream = Files.list(dir)) {
                Path found = stream
                        .filter(p -> p.getFileName().toString().startsWith(prefix))
                        .findFirst()
                        .orElseThrow(() -> DomainException.notFound("FILE_NOT_FOUND", "Archivo adjunto no encontrado."));
                return Files.readAllBytes(found);
            }
        } catch (DomainException e) {
            throw e;
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo leer el archivo desde disco", e);
        }
    }

    public void deleteByPrefix(String folder, UUID entityId) {
        try {
            Path dir = rootDir.resolve(folder).normalize();
            if (!Files.exists(dir)) return;
            String prefix = entityId.toString() + "_";
            try (var stream = Files.list(dir)) {
                for (Path p : stream.filter(p -> p.getFileName().toString().startsWith(prefix)).toList()) {
                    Files.deleteIfExists(p);
                }
            }
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo eliminar el archivo en disco", e);
        }
    }

    private String sanitize(String name) {
        if (name == null || name.isBlank()) return "documento.bin";
        return name.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
