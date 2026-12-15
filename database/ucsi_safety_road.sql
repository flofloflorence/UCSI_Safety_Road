-- ============================================================================
-- UCSI_Safety_Road - Database Schema & Seed Data
-- ----------------------------------------------------------------------------
-- Import this file once in phpMyAdmin (Import tab).
-- WARNING: Re-importing drops and recreates every table, so any existing
--          reports, comments, and upvotes will be deleted.
--
-- Default test accounts
--   admin@ucsiuniversity.edu.my  / ucsiADMIN#123  (admin)
--   john@ucsiuniversity.edu.my   / ucsiJOHN#123   (user)
--   mary@ucsiuniversity.edu.my   / ucsiMARY#123   (user)
--
-- Relationships:
--   1:1  reports  <-> resolutions      (UNIQUE resolutions.report_id)
--   1:M  users    --> reports, categories --> reports, reports --> report_comments
--   M:M  reports  <-> companies        (report_company)
--   M:M  users    <-> reports          (report_upvotes)
-- ============================================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+08:00";
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS `ucsi_safety_road`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
USE `ucsi_safety_road`;

-- Drop tables in reverse dependency order so the script can be re-imported
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `report_upvotes`;
DROP TABLE IF EXISTS `report_comments`;
DROP TABLE IF EXISTS `resolutions`;
DROP TABLE IF EXISTS `report_company`;
DROP TABLE IF EXISTS `reports`;
DROP TABLE IF EXISTS `companies`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. users: registered accounts (students/staff = 'user', facility team = 'admin')
-- ----------------------------------------------------------------------------
CREATE TABLE `users` (
  `id`            INT(11)              NOT NULL AUTO_INCREMENT COMMENT 'Unique identifier for each user.',
  `username`      VARCHAR(255)         NOT NULL COMMENT 'Display name of the user.',
  `email`         VARCHAR(255)         NOT NULL COMMENT 'Email address used for login.',
  `password_hash` VARCHAR(255)         NOT NULL COMMENT 'Bcrypt hashed password.',
  `role`          ENUM('user','admin') NOT NULL DEFAULT 'user' COMMENT 'Access level.',
  `created_at`    TIMESTAMP            NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Registration time.',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `users` (`id`, `username`, `email`, `password_hash`, `role`) VALUES
(1, 'Campus Administrator', 'admin@ucsiuniversity.edu.my', '$2y$10$AOoLc8x2i5/atuRiKeZJeeXTve5VQ54/SwooxPlpYAUWROc3pRuZ2', 'admin'),
(2, 'John', 'john@ucsiuniversity.edu.my', '$2y$10$oR1Zeg1sQSzigw3x25pjZOAX3YUrdxsbXkk23bQsEWBTZHvnhns4W', 'user'),
(3, 'Mary', 'mary@ucsiuniversity.edu.my', '$2y$10$cNXdXcNHKxTtn2Gfilc1fuinBUdU1kdaxx8Rzan7Lua0zFqHVAp06', 'user');

-- ----------------------------------------------------------------------------
-- 2. categories: types of road issues
-- ----------------------------------------------------------------------------
CREATE TABLE `categories` (
  `id`   INT(11)      NOT NULL AUTO_INCREMENT COMMENT 'Unique identifier for category.',
  `name` VARCHAR(100) NOT NULL COMMENT 'Name of issue (e.g., Pothole).',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `categories` (`id`, `name`) VALUES
(1, 'Pothole'),
(2, 'Road Crack / Damaged Road Surface'),
(3, 'Road Works / Construction'),
(4, 'Temporary Road Closure'),
(5, 'Damaged Traffic Sign'),
(6, 'Damaged Pedestrian Crossing'),
(7, 'Unsafe Road Condition'),
(8, 'Flooded Road'),
(9, 'Fallen Tree / Road Blockage'),
(10, 'Obstacle on Road'),
(11, 'Poor Street Lighting'),
(12, 'Other');

-- ----------------------------------------------------------------------------
-- 3. companies: authorised maintenance contractors
-- ----------------------------------------------------------------------------
CREATE TABLE `companies` (
  `id`           INT(11)      NOT NULL AUTO_INCREMENT COMMENT 'Unique identifier for company.',
  `company_name` VARCHAR(255) NOT NULL COMMENT 'Name of the maintenance contractor.',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `companies` (`id`, `company_name`) VALUES
(1, 'UCSI Campus Rapid Maintenance Team'),
(2, 'Klang Valley Road Repair Sdn Bhd'),
(3, 'UCSI Grounds & Tree Trimming Services'),
(4, 'FloodGuard Drainage Services'),
(5, 'UCSI Electrical & Lighting Services');

-- ----------------------------------------------------------------------------
-- 4. reports: road issue tickets submitted by users
-- ----------------------------------------------------------------------------
CREATE TABLE `reports` (
  `id`            INT(11)        NOT NULL AUTO_INCREMENT COMMENT 'Unique ticket number.',
  `user_id`       INT(11)        NOT NULL COMMENT 'User who submitted the report.',
  `category_id`   INT(11)        NOT NULL COMMENT 'Type of issue reported.',
  `description`   TEXT           DEFAULT NULL COMMENT 'Description of the issue.',
  `lat`           DECIMAL(10,8)  NOT NULL COMMENT 'Latitude from Leaflet map.',
  `lng`           DECIMAL(11,8)  NOT NULL COMMENT 'Longitude from Leaflet map.',
  `photo_path`    TEXT           NOT NULL COMMENT 'Uploaded image paths (comma-separated).',
  `status`        ENUM('pending approval','assigned','in progress','resolved','invalid')
                                 NOT NULL DEFAULT 'pending approval' COMMENT 'Current workflow state.',
  `admin_remarks` TEXT           DEFAULT NULL COMMENT 'Timestamped admin action history.',
  `created_at`    TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Time of submission.',
  `updated_at`    DATETIME       DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Time of last status update.',
  PRIMARY KEY (`id`),
  KEY `idx_reports_user` (`user_id`),
  KEY `idx_reports_category` (`category_id`),
  KEY `idx_reports_status` (`status`),
  CONSTRAINT `fk_reports_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`)      ON DELETE CASCADE,
  CONSTRAINT `fk_reports_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=1001 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ----------------------------------------------------------------------------
-- 5. report_company: M:M link between reports and contractors
-- Composite primary key prevents the same contractor being linked to a report twice.
-- ----------------------------------------------------------------------------
CREATE TABLE `report_company` (
  `report_id`  INT(11) NOT NULL COMMENT 'Report assigned.',
  `company_id` INT(11) NOT NULL COMMENT 'Contractor assigned to fix it.',
  PRIMARY KEY (`report_id`, `company_id`),
  KEY `idx_rc_company` (`company_id`),
  CONSTRAINT `fk_rc_report`  FOREIGN KEY (`report_id`)  REFERENCES `reports` (`id`)   ON DELETE CASCADE,
  CONSTRAINT `fk_rc_company` FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ----------------------------------------------------------------------------
-- 6. resolutions: 1:1 closing record for a resolved report
-- ----------------------------------------------------------------------------
CREATE TABLE `resolutions` (
  `id`               INT(11)   NOT NULL AUTO_INCREMENT COMMENT 'Unique resolution record ID.',
  `report_id`        INT(11)   NOT NULL COMMENT 'Report being closed.',
  `after_photo_path` TEXT      NOT NULL COMMENT 'Proof of repair photo path.',
  `remarks`          TEXT      DEFAULT NULL COMMENT 'Admin closing comments.',
  `resolved_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Time of closure.',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_resolutions_report` (`report_id`),
  CONSTRAINT `fk_resolutions_report` FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ----------------------------------------------------------------------------
-- 7. report_comments: community forum comments (1:M reports -> comments)
-- ----------------------------------------------------------------------------
CREATE TABLE `report_comments` (
  `id`         INT(11)   NOT NULL AUTO_INCREMENT COMMENT 'Unique comment ID.',
  `report_id`  INT(11)   NOT NULL COMMENT 'Forum post (report) being commented on.',
  `user_id`    INT(11)   NOT NULL COMMENT 'Author of the comment.',
  `comment`    TEXT      NOT NULL COMMENT 'Comment text (max 500 characters, checked in PHP).',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Time of comment.',
  PRIMARY KEY (`id`),
  KEY `idx_comments_report` (`report_id`),
  KEY `idx_comments_user` (`user_id`),
  CONSTRAINT `fk_comments_report` FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_comments_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ----------------------------------------------------------------------------
-- 8. report_upvotes: M:M between users and reports
-- Composite primary key = one upvote per user per report.
-- ----------------------------------------------------------------------------
CREATE TABLE `report_upvotes` (
  `report_id`  INT(11)   NOT NULL COMMENT 'Forum post (report) upvoted.',
  `user_id`    INT(11)   NOT NULL COMMENT 'User who upvoted.',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Time of upvote.',
  PRIMARY KEY (`report_id`, `user_id`),
  KEY `idx_upvotes_user` (`user_id`),
  CONSTRAINT `fk_upvotes_report` FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_upvotes_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;