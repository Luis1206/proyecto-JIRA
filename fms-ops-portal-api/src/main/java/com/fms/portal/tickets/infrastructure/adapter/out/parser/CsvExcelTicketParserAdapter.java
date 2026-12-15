package com.fms.portal.tickets.infrastructure.adapter.out.parser;

import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.domain.port.out.TicketFileParserPort;
import com.opencsv.CSVReader;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.util.*;

@Component
public class CsvExcelTicketParserAdapter implements TicketFileParserPort {

    private static final Set<String> SUPPORTED_ENCODINGS = Set.of("utf-8", "windows-1252", "euc-kr");

    @Override
    public List<ParsedTicketRow> parse(String fileName, InputStream content, String encoding) {
        String lowerName = fileName == null ? "" : fileName.toLowerCase(Locale.ROOT);
        if (lowerName.endsWith(".xlsx")) {
            return parseExcel(content);
        }
        if (lowerName.endsWith(".csv")) {
            String enc = (encoding == null || encoding.isBlank()) ? "utf-8" : encoding.trim().toLowerCase(Locale.ROOT);
            if (!SUPPORTED_ENCODINGS.contains(enc)) {
                throw DomainException.badRequest("UNSUPPORTED_ENCODING", "Encoding no soportado: " + encoding);
            }
            return parseCsv(content, Charset.forName(enc));
        }
        throw DomainException.badRequest("UNSUPPORTED_FILE_TYPE", "Solo se permiten archivos .csv o .xlsx.");
    }

    private List<ParsedTicketRow> parseCsv(InputStream content, Charset charset) {
        try (CSVReader reader = new CSVReader(new InputStreamReader(content, charset))) {
            List<String[]> rows = reader.readAll();
            return mapRows(rows);
        } catch (DomainException e) {
            throw e;
        } catch (Exception e) {
            throw DomainException.badRequest("CSV_PARSE_ERROR", "No se pudo leer el archivo CSV: " + e.getMessage());
        }
    }

    private List<ParsedTicketRow> parseExcel(InputStream content) {
        try (Workbook workbook = new XSSFWorkbook(content)) {
            Sheet sheet = workbook.getSheetAt(0);
            DataFormatter formatter = new DataFormatter();
            List<String[]> rows = new ArrayList<>();
            for (Row row : sheet) {
                int lastCell = row.getLastCellNum();
                if (lastCell <= 0) continue;
                String[] cells = new String[lastCell];
                for (int i = 0; i < lastCell; i++) {
                    Cell cell = row.getCell(i);
                    cells[i] = cell == null ? "" : formatter.formatCellValue(cell);
                }
                rows.add(cells);
            }
            return mapRows(rows);
        } catch (DomainException e) {
            throw e;
        } catch (Exception e) {
            throw DomainException.badRequest("XLSX_PARSE_ERROR", "No se pudo leer el archivo Excel: " + e.getMessage());
        }
    }

    private List<ParsedTicketRow> mapRows(List<String[]> rows) {
        if (rows.isEmpty()) {
            throw DomainException.badRequest("EMPTY_FILE", "El archivo no contiene filas.");
        }
        String[] header = rows.getFirst();
        int numIdx = findColumn(header, "ticket", "numero", "número", "id", "번호");
        int subjIdx = findColumn(header, "asunto", "subject", "titulo", "título", "제목");
        int statusIdx = findColumn(header, "estado", "status", "상태");

        if (numIdx < 0 || subjIdx < 0) {
            throw DomainException.badRequest("MISSING_COLUMNS", "El archivo debe incluir columnas de Ticket Número y Asunto.");
        }

        Map<String, ParsedTicketRow> deduplicated = new LinkedHashMap<>();
        for (int i = 1; i < rows.size(); i++) {
            String[] row = rows.get(i);
            String number = cleanCell(row, numIdx);
            if (number.isBlank()) continue;
            String subject = cleanCell(row, subjIdx);
            String status = statusIdx >= 0 ? cleanCell(row, statusIdx) : "Abierto";
            if (status.isBlank()) status = "Abierto";
            deduplicated.put(number, new ParsedTicketRow(number, subject.isBlank() ? "(Sin asunto)" : subject, status));
        }
        return new ArrayList<>(deduplicated.values());
    }

    private int findColumn(String[] header, String... keywords) {
        for (int i = 0; i < header.length; i++) {
            String h = header[i] == null ? "" : header[i].replace("\uFEFF", "").trim().toLowerCase(Locale.ROOT);
            for (String kw : keywords) {
                if (h.contains(kw)) return i;
            }
        }
        return -1;
    }

    private String cleanCell(String[] row, int idx) {
        if (idx < 0 || idx >= row.length || row[idx] == null) return "";
        return row[idx].replace("\uFEFF", "").trim();
    }
}
