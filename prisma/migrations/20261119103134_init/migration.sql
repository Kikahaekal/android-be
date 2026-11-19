-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    `jenis_kelamin` ENUM('L', 'P') NULL,
    `tanggal_lahir` DATE NULL,
    `tinggi_cm` DECIMAL(5, 2) NULL,
    `level_aktivitas` VARCHAR(50) NULL,
    `tujuan` ENUM('cutting', 'bulking', 'maintain') NULL,
    `target_kalori` INTEGER NULL,
    `target_protein` DECIMAL(8, 2) NULL,
    `target_karbo` DECIMAL(8, 2) NULL,
    `target_lemak` DECIMAL(8, 2) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `workout_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `tanggal` DATE NOT NULL,
    `catatan` TEXT NULL,
    `total_durasi_menit` INTEGER NOT NULL,
    `total_kalori_terbakar` DECIMAL(8, 2) NOT NULL,

    INDEX `workout_logs_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `workout_log_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `workout_log_id` INTEGER NOT NULL,
    `exercise_id` INTEGER NOT NULL,
    `set_ke` TINYINT NOT NULL,
    `reps` INTEGER NOT NULL,
    `beban_kg` DECIMAL(6, 2) NOT NULL,
    `durasi_menit` DECIMAL(6, 2) NOT NULL,

    INDEX `workout_log_items_workout_log_id_idx`(`workout_log_id`),
    INDEX `workout_log_items_exercise_id_idx`(`exercise_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exercises` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(100) NOT NULL,
    `kategori` VARCHAR(50) NOT NULL,
    `otot_utama` VARCHAR(50) NOT NULL,
    `met_value` DECIMAL(4, 2) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `nutrition_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `tanggal` DATE NOT NULL,
    `waktu_makan` ENUM('sarapan', 'siang', 'malam', 'snack') NOT NULL,

    INDEX `nutrition_logs_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `nutrition_log_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nutrition_log_id` INTEGER NOT NULL,
    `food_id` INTEGER NOT NULL,
    `jumlah_gram` DECIMAL(8, 2) NOT NULL,
    `kalori` DECIMAL(8, 2) NOT NULL,
    `protein_g` DECIMAL(8, 2) NOT NULL,
    `karbo_g` DECIMAL(8, 2) NOT NULL,
    `lemak_g` DECIMAL(8, 2) NOT NULL,

    INDEX `nutrition_log_items_nutrition_log_id_idx`(`nutrition_log_id`),
    INDEX `nutrition_log_items_food_id_idx`(`food_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `foods` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(100) NOT NULL,
    `kalori_per_100g` DECIMAL(8, 2) NOT NULL,
    `protein_per_100g` DECIMAL(8, 2) NOT NULL,
    `karbo_per_100g` DECIMAL(8, 2) NOT NULL,
    `lemak_per_100g` DECIMAL(8, 2) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `body_weight_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `tanggal` DATE NOT NULL,
    `berat_kg` DECIMAL(5, 2) NOT NULL,

    INDEX `body_weight_logs_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refresh_tokens_token_hash_key`(`token_hash`),
    INDEX `refresh_tokens_user_id_idx`(`user_id`),
    INDEX `refresh_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `workout_logs` ADD CONSTRAINT `workout_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `workout_log_items` ADD CONSTRAINT `workout_log_items_workout_log_id_fkey` FOREIGN KEY (`workout_log_id`) REFERENCES `workout_logs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `workout_log_items` ADD CONSTRAINT `workout_log_items_exercise_id_fkey` FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `nutrition_logs` ADD CONSTRAINT `nutrition_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `nutrition_log_items` ADD CONSTRAINT `nutrition_log_items_nutrition_log_id_fkey` FOREIGN KEY (`nutrition_log_id`) REFERENCES `nutrition_logs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `nutrition_log_items` ADD CONSTRAINT `nutrition_log_items_food_id_fkey` FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `body_weight_logs` ADD CONSTRAINT `body_weight_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
