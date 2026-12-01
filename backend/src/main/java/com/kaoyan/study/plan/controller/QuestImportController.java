package com.kaoyan.study.plan.controller;

import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.service.QuestImportService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/plan/quest-imports")
public class QuestImportController {
    private final QuestImportService service;
    public QuestImportController(QuestImportService service) { this.service=service; }
    @PostMapping("/preview")
    public QuestImportService.Preview preview(@Valid @RequestBody PlanImportRequest request) { return service.preview(request.document()); }
    @PostMapping("/confirm")
    public PlanImportPreview confirm(@Valid @RequestBody PlanImportRequest request) { return service.confirm(request); }
}
