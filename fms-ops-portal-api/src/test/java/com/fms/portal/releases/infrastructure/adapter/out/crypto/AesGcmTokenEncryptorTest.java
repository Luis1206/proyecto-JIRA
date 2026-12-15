package com.fms.portal.releases.infrastructure.adapter.out.crypto;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AesGcmTokenEncryptorTest {

    @Test
    void encryptAndDecrypt_roundTripPreservesTokenWithUniqueIv() {
        AesGcmTokenEncryptor encryptor = new AesGcmTokenEncryptor("test-master-key-2026");

        AesGcmTokenEncryptor.EncryptedPayload p1 = encryptor.encrypt("glpat-secret-token-123");
        AesGcmTokenEncryptor.EncryptedPayload p2 = encryptor.encrypt("glpat-secret-token-123");

        assertThat(p1.cipherTextBase64()).isNotEqualTo("glpat-secret-token-123");
        assertThat(p1.ivBase64()).isNotEqualTo(p2.ivBase64());
        assertThat(encryptor.decrypt(p1.cipherTextBase64(), p1.ivBase64())).isEqualTo("glpat-secret-token-123");
    }
}
