package com.sicklesathi.common.security;

public record AuthenticatedUser(
        String userId,
        String username,
        String role,
        String village,
        String district
) {}
