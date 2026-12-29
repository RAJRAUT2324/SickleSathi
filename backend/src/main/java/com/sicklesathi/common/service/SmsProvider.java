package com.sicklesathi.common.service;

import com.sicklesathi.common.model.SmsOutboxEntry;

public interface SmsProvider {
    String providerName();
    SmsOutboxEntry send(String toNumber, String payload);
}
