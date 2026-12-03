package com.kaoyan.study.target;

import com.kaoyan.study.target.dto.TargetRequest;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class TargetRequestTest {
    private static final ValidatorFactory FACTORY = Validation.buildDefaultValidatorFactory();

    @AfterAll
    static void closeValidator() {
        FACTORY.close();
    }

    @ParameterizedTest
    @ValueSource(strings = {"/relative", "file:///local", "mailto:user@example.com", "https://",
            "http:///path", "https:// bad.example", "https://school.example:99999", "https://[invalid"})
    void rejectsNonWebAndMalformedLinkAddresses(String address) {
        var request = withLinks(List.of(new TargetRequest.LinkRequest(address, null)));
        assertThat(FACTORY.getValidator().validate(request)).isNotEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"HTTP://localhost:8080/info", "https://[::1]/catalog",
            "  https://示例.中国/招生?专业=计算机#计划  "})
    void acceptsCompleteWebLinks(String address) {
        var request = withLinks(List.of(new TargetRequest.LinkRequest(address, null)));
        assertThat(FACTORY.getValidator().validate(request)).isEmpty();
    }

    @Test
    void acceptsNoLinksButRejectsNullElements() {
        var validator = FACTORY.getValidator();
        assertThat(validator.validate(withLinks(null))).isEmpty();
        assertThat(validator.validate(withLinks(List.of()))).isEmpty();
        assertThat(validator.validate(withLinks(Collections.singletonList(null)))).isNotEmpty();
    }

    private TargetRequest withLinks(List<TargetRequest.LinkRequest> links) {
        return new TargetRequest("院校", null, null, null, null, links, 0L);
    }
}
