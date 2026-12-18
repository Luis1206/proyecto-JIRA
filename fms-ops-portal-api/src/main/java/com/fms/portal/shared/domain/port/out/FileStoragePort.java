package com.fms.portal.shared.domain.port.out;

import java.util.UUID;

public interface FileStoragePort {

    String save(String folder, UUID entityId, String originalFileName, byte[] bytes);

    byte[] loadByPrefix(String folder, UUID entityId);

    void deleteByPrefix(String folder, UUID entityId);
}
