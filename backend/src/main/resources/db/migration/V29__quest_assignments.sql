CREATE TABLE task_quest (
    task_id BIGINT NOT NULL PRIMARY KEY,
    quest VARCHAR(8) NOT NULL,
    CONSTRAINT fk_task_quest_task FOREIGN KEY (task_id) REFERENCES task(id) ON DELETE CASCADE,
    CONSTRAINT ck_task_quest CHECK (quest IN ('MAIN', 'SIDE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE review_quest (
    review_item_id BIGINT NOT NULL PRIMARY KEY,
    quest VARCHAR(8) NOT NULL,
    CONSTRAINT fk_review_quest_item FOREIGN KEY (review_item_id) REFERENCES review_item(id) ON DELETE CASCADE,
    CONSTRAINT ck_review_quest CHECK (quest IN ('MAIN', 'SIDE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
