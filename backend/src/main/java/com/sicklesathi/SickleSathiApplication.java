package com.sicklesathi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SickleSathiApplication {
    public static void main(String[] args) {
        SpringApplication.run(SickleSathiApplication.class, args);
    }
}
