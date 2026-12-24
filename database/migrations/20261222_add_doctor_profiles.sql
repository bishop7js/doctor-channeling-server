-- Migration: 20261222_add_doctor_profiles
-- Purpose: Add doctor profile details for DOCTOR registrations (general-doctor model).

-- UP
CREATE TABLE IF NOT EXISTS doctor_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  experience_years SMALLINT UNSIGNED NOT NULL,
  qualifications TEXT NOT NULL,
  home_visit_available TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctor_profiles_user_id (user_id),
  CONSTRAINT fk_doctor_profiles_user_id FOREIGN KEY (user_id)
    REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT chk_doctor_profiles_experience_years CHECK (experience_years <= 80)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DOWN
-- Run these statements manually when rollback is required:
-- DROP TABLE IF EXISTS doctor_profiles;
