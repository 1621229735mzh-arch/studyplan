-- NULL preserves the retry checks available for records written before this migration.
ALTER TABLE study_record
    ADD COLUMN submission_signature VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL;
