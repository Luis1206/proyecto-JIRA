package com.fms.portal.tickets.domain.port.out;

import java.io.InputStream;
import java.util.List;

public interface TicketFileParserPort {

    record ParsedTicketRow(String ticketNumber, String subject, String externalStatus) {}

    List<ParsedTicketRow> parse(String fileName, InputStream content, String encoding);
}
