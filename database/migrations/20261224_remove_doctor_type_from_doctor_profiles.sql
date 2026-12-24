-- Migration: 20261224_remove_doctor_type_from_doctor_profiles
-- Purpose: Compatibility cleanup for older schemas that still contain doctor_type in doctor_profiles.

-- UP
-- NOTE:
-- New/fresh databases should already be aligned by 20261222_add_doctor_profiles.sql.
-- This migration is safe to run on aligned schemas (it becomes a no-op).
SET @current_schema = DATABASE();

-- Drop legacy doctor_type index if present.
SET @doctor_type_idx_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = @current_schema
    AND table_name = 'doctor_profiles'
    AND index_name = 'idx_doctor_profiles_doctor_type'
);
SET @drop_doctor_type_idx_sql = IF(
  @doctor_type_idx_exists > 0,
  'ALTER TABLE doctor_profiles DROP INDEX idx_doctor_profiles_doctor_type',
  'SELECT 1'
);
PREPARE stmt FROM @drop_doctor_type_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Drop legacy doctor_type column if present.
SET @doctor_type_col_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = @current_schema
    AND table_name = 'doctor_profiles'
    AND column_name = 'doctor_type'
);
SET @drop_doctor_type_col_sql = IF(
  @doctor_type_col_exists > 0,
  'ALTER TABLE doctor_profiles DROP COLUMN doctor_type',
  'SELECT 1'
);
PREPARE stmt FROM @drop_doctor_type_col_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- DOWN
-- Run these statements manually when rollback is required:
-- SET @current_schema = DATABASE();
-- SET @doctor_type_col_exists = (
--   SELECT COUNT(*)
--   FROM information_schema.columns
--   WHERE table_schema = @current_schema
--     AND table_name = 'doctor_profiles'
--     AND column_name = 'doctor_type'
-- );
-- SET @add_doctor_type_col_sql = IF(
--   @doctor_type_col_exists = 0,
--   'ALTER TABLE doctor_profiles ADD COLUMN doctor_type VARCHAR(100) NOT NULL DEFAULT ''General Doctor'' AFTER user_id',
--   'SELECT 1'
-- );
-- PREPARE stmt FROM @add_doctor_type_col_sql;
-- EXECUTE stmt;
-- DEALLOCATE PREPARE stmt;
--
-- SET @doctor_type_idx_exists = (
--   SELECT COUNT(*)
--   FROM information_schema.statistics
--   WHERE table_schema = @current_schema
--     AND table_name = 'doctor_profiles'
--     AND index_name = 'idx_doctor_profiles_doctor_type'
-- );
-- SET @add_doctor_type_idx_sql = IF(
--   @doctor_type_idx_exists = 0,
--   'ALTER TABLE doctor_profiles ADD INDEX idx_doctor_profiles_doctor_type (doctor_type)',
--   'SELECT 1'
-- );
-- PREPARE stmt FROM @add_doctor_type_idx_sql;
-- EXECUTE stmt;
-- DEALLOCATE PREPARE stmt;
