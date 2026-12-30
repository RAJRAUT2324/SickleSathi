package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.User;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends MongoRepository<User, String> {
    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
    List<User> findByRole(User.Role role);
    List<User> findByRoleAndVillageIgnoreCase(User.Role role, String village);
}
