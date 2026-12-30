package com.sicklesathi.alerts;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

/**
 * Env-configured SMTP alert sender with DRY_RUN mode (default true) and retry/backoff.
 */
@Service
public class EmailAlertSender {
    private static final Logger log = LoggerFactory.getLogger(EmailAlertSender.class);

    public record SendResult(String status, int attempts, String errorMessage, List<String> finalRecipients) {}

    private final boolean dryRun;
    private final String mailHost;
    private final int mailPort;
    private final String mailUser;
    private final String mailPassword;
    private final String mailFrom;
    private final String recipientOverride;

    public EmailAlertSender(
            @Value("${ALERT_DRY_RUN:true}") boolean dryRun,
            @Value("${MAIL_HOST:}") String mailHost,
            @Value("${MAIL_PORT:465}") int mailPort,
            @Value("${MAIL_USER:}") String mailUser,
            @Value("${MAIL_PASSWORD:}") String mailPassword,
            @Value("${MAIL_FROM:no-reply@sicklesathi.local}") String mailFrom,
            @Value("${ALERT_RECIPIENT_OVERRIDE:}") String recipientOverride
    ) {
        this.dryRun = dryRun;
        this.mailHost = mailHost == null ? "" : mailHost.trim();
        this.mailPort = mailPort;
        this.mailUser = mailUser == null ? "" : mailUser.trim();
        this.mailPassword = mailPassword == null ? "" : mailPassword;
        this.mailFrom = (mailFrom == null || mailFrom.isBlank()) ? "no-reply@sicklesathi.local" : mailFrom.trim();
        this.recipientOverride = recipientOverride == null ? "" : recipientOverride.trim();
    }

    public boolean isDryRun() {
        return dryRun;
    }

    public SendResult send(List<String> recipients, String subject, String body) {
        List<String> target = !recipientOverride.isEmpty()
                ? List.of(recipientOverride)
                : recipients.stream().filter(r -> r != null && r.contains("@")).distinct().toList();

        if (target.isEmpty()) {
            return new SendResult("SKIPPED_NO_RECIPIENT", 0, "No valid recipient email configured", target);
        }

        if (dryRun) {
            log.info("[ALERT DRY_RUN] Would send '{}' to {}", subject, target);
            return new SendResult("DRY_RUN_LOGGED", 1, null, target);
        }

        if (mailHost.isEmpty() || mailUser.isEmpty() || mailPassword.isEmpty()) {
            return new SendResult("FAILED", 0, "SMTP env vars (MAIL_HOST, MAIL_USER, MAIL_PASSWORD) not configured", target);
        }

        String lastErr = null;
        int maxAttempts = 3;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                sendViaSmtpSsl(target, subject, body);
                return new SendResult("SENT", attempt, null, target);
            } catch (Exception ex) {
                lastErr = ex.getMessage();
                log.warn("SMTP attempt {}/{} failed for '{}': {}", attempt, maxAttempts, subject, lastErr);
                if (attempt < maxAttempts) {
                    try {
                        Thread.sleep(250L * (1L << (attempt - 1)));
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
        }
        return new SendResult("FAILED", maxAttempts, lastErr, target);
    }

    private void sendViaSmtpSsl(List<String> toList, String subject, String body) throws Exception {
        try (Socket socket = SSLSocketFactory.getDefault().createSocket(mailHost, mailPort);
             BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
             BufferedWriter out = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8))) {
            socket.setSoTimeout(10_000);
            expect(in, "220");
            cmd(out, in, "EHLO sicklesathi.local", "250");
            cmd(out, in, "AUTH LOGIN", "334");
            cmd(out, in, Base64.getEncoder().encodeToString(mailUser.getBytes(StandardCharsets.UTF_8)), "334");
            cmd(out, in, Base64.getEncoder().encodeToString(mailPassword.getBytes(StandardCharsets.UTF_8)), "235");
            cmd(out, in, "MAIL FROM:<" + mailFrom + ">", "250");
            for (String to : toList) {
                cmd(out, in, "RCPT TO:<" + to + ">", "250");
            }
            cmd(out, in, "DATA", "354");
            out.write("From: " + mailFrom + "\r\n");
            out.write("To: " + String.join(", ", toList) + "\r\n");
            out.write("Subject: " + subject + "\r\n");
            out.write("Content-Type: text/plain; charset=UTF-8\r\n\r\n");
            out.write(body.replace("\n", "\r\n") + "\r\n.\r\n");
            out.flush();
            expect(in, "250");
            cmd(out, in, "QUIT", "221");
        }
    }

    private void cmd(BufferedWriter out, BufferedReader in, String line, String expectedCode) throws Exception {
        out.write(line + "\r\n");
        out.flush();
        expect(in, expectedCode);
    }

    private void expect(BufferedReader in, String code) throws Exception {
        String line;
        while ((line = in.readLine()) != null) {
            if (line.length() >= 4 && line.charAt(3) == '-') continue;
            if (!line.startsWith(code)) {
                throw new IllegalStateException("Unexpected SMTP response: " + line);
            }
            return;
        }
        throw new IllegalStateException("SMTP connection closed unexpectedly");
    }
}
