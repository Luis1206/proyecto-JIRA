package com.fms.portal.releases.infrastructure.adapter.out.docx;

import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

@Component
public class DocxReleaseNotesGenerator {

    public record ReleaseNotesData(
            String areaCode,
            String version,
            String environment,
            String plannedDate,
            String ownerName,
            String status,
            String description,
            String customNote,
            List<String> csrs,
            List<String> tickets,
            List<String> uatItems,
            boolean includeSummary,
            boolean includeCsrs,
            boolean includeTickets,
            boolean includeUat,
            boolean includeRollback
    ) {}

    public byte[] generate(ReleaseNotesData data) {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            addTitle(doc, "LG CNS · BOGOTA FMS — Notas de la Version " + data.version());
            addBody(doc, "Area: " + data.areaCode() + " | Entorno: " + data.environment()
                    + " | Fecha: " + data.plannedDate() + " | Responsable: " + data.ownerName());

            if (data.includeSummary()) {
                addHeading(doc, "1. Resumen Ejecutivo");
                addBody(doc, data.description());
                if (data.customNote() != null && !data.customNote().isBlank()) {
                    addBody(doc, "Nota operativa: " + data.customNote());
                }
            }

            if (data.includeCsrs()) {
                addHeading(doc, "2. CSRs Incluidos (" + data.csrs().size() + ")");
                if (data.csrs().isEmpty()) {
                    addBody(doc, "Sin CSRs vinculados.");
                } else {
                    for (String csr : data.csrs()) {
                        addBullet(doc, csr);
                    }
                }
            }

            if (data.includeTickets()) {
                addHeading(doc, "3. Tiquetes Operativos Asociados (" + data.tickets().size() + ")");
                if (data.tickets().isEmpty()) {
                    addBody(doc, "Sin tiquetes vinculados.");
                } else {
                    for (String t : data.tickets()) {
                        addBullet(doc, t);
                    }
                }
            }

            if (data.includeUat()) {
                addHeading(doc, "4. Validaciones UAT / ETC (" + data.uatItems().size() + ")");
                if (data.uatItems().isEmpty()) {
                    addBody(doc, "Sin solicitudes UAT/ETC vinculadas.");
                } else {
                    for (String u : data.uatItems()) {
                        addBullet(doc, u);
                    }
                }
            }

            if (data.includeRollback()) {
                addHeading(doc, "5. Plan de Reversion (Rollback)");
                addBody(doc, "Ante anomalias durante la ventana de monitoreo post-despliegue, restaurar el artefacto previo del area "
                        + data.areaCode() + " y notificar al equipo operativo.");
            }

            doc.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo generar el archivo Word (.docx)", e);
        }
    }

    private void addTitle(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        XWPFRun r = p.createRun();
        r.setBold(true);
        r.setFontSize(16);
        r.setColor("0F4C3A");
        r.setText(text);
    }

    private void addHeading(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(200);
        XWPFRun r = p.createRun();
        r.setBold(true);
        r.setFontSize(12);
        r.setColor("0F4C3A");
        r.setText(text);
    }

    private void addBody(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        XWPFRun r = p.createRun();
        r.setFontSize(10);
        r.setText(text == null ? "" : text);
    }

    private void addBullet(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        XWPFRun r = p.createRun();
        r.setFontSize(10);
        r.setText("• " + text);
    }
}
