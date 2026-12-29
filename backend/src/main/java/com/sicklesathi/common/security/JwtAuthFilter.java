package com.sicklesathi.common.security;

import com.sicklesathi.common.repository.DeviceSessionRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final DeviceSessionRepository deviceSessionRepository;

    public JwtAuthFilter(JwtService jwtService, DeviceSessionRepository deviceSessionRepository) {
        this.jwtService = jwtService;
        this.deviceSessionRepository = deviceSessionRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            try {
                Claims claims = jwtService.parseToken(token);
                String username = claims.getSubject();
                String role = claims.get("role", String.class);
                String userId = claims.get("userId", String.class);
                String village = claims.get("village", String.class);
                String district = claims.get("district", String.class);
                String deviceId = request.getHeader("X-Device-Id");
                if (deviceId != null && !deviceId.isBlank()) {
                    var sessionOpt = deviceSessionRepository.findByUserIdAndDeviceId(username, deviceId.trim());
                    if (sessionOpt.isPresent() && sessionOpt.get().isRevoked()) {
                        SecurityContextHolder.clearContext();
                        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                        response.setContentType("application/json");
                        response.getWriter().write("{\"error\":\"DEVICE_REVOKED\",\"message\":\"This device session has been revoked.\"}");
                        return;
                    }
                }
                AuthenticatedUser principal = new AuthenticatedUser(userId, username, role, village, district);
                var auth = new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + role))
                );
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (JwtException | IllegalArgumentException ex) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }
}
