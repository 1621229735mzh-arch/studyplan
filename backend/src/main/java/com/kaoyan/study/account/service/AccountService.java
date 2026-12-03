package com.kaoyan.study.account.service;

import com.kaoyan.study.account.entity.Account;
import com.kaoyan.study.account.mapper.AccountMapper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Optional;

/**
 * 账号用例。
 *
 * <p>本系统只有预设账号、不开放注册，因此这里不提供注册入口，
 * 仅提供登录时需要的读取与首次启动时的账号初始化。
 */
@Service
public class AccountService {

    private final AccountMapper accountMapper;
    private final PasswordEncoder passwordEncoder;

    public AccountService(AccountMapper accountMapper, PasswordEncoder passwordEncoder) {
        this.accountMapper = accountMapper;
        this.passwordEncoder = passwordEncoder;
    }

    public Optional<Account> findByUsername(String username) {
        if (username == null || username.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(accountMapper.findByUsername(username));
    }

    /**
     * 创建预设账号，口令以 BCrypt 哈希保存。
     *
     * @return 是否实际创建（账号已存在时返回 false，不覆盖已有口令）
     */
    @Transactional(isolation = Isolation.SERIALIZABLE)
    public boolean createPresetAccount(String username, String rawPassword) {
        if (!StringUtils.hasText(username)) {
            throw new IllegalStateException("请设置有效的 PRESET_ACCOUNT_USERNAME 后再启动。");
        }
        if (accountMapper.findByUsername(username) != null) {
            return false;
        }
        // 首次建号时串行化空表检查，使同时启动的实例也遵守单账号约束。
        if (accountMapper.countAll() > 0) {
            throw new IllegalStateException("数据库已有账号，请核对 PRESET_ACCOUNT_USERNAME 和数据库连接后再启动。");
        }
        if (!StringUtils.hasText(rawPassword)) {
            throw new IllegalStateException("尚未创建预设账号，请设置 PRESET_ACCOUNT_PASSWORD 后再启动。");
        }
        Account account = new Account();
        account.setUsername(username);
        account.setPasswordHash(passwordEncoder.encode(rawPassword));
        account.setEnabled(true);
        accountMapper.insert(account);
        return true;
    }

    /** 修改口令。用于账号维护，不暴露未受保护的接口。 */
    @Transactional
    public void changePassword(Long accountId, String rawPassword) {
        accountMapper.updatePasswordHash(accountId, passwordEncoder.encode(rawPassword));
    }
}
