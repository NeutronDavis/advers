-- CreateTable
CREATE TABLE `radio_stations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `frequency` VARCHAR(20) NULL,
    `city` VARCHAR(100) NULL,
    `reach_note` VARCHAR(255) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `radio_stations_name_frequency_city_key`(`name`, `frequency`, `city`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_categories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `unit_label` VARCHAR(20) NULL,
    `pricing_mode` ENUM('TIMED', 'FLAT') NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `ad_categories_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_category_options` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `category_id` INTEGER NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `label` VARCHAR(50) NOT NULL,
    `value_from` INTEGER NULL,
    `value_to` INTEGER NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `ad_category_options_category_id_code_key`(`category_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `time_slots` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(50) NOT NULL,
    `day_type` ENUM('WEEKDAY', 'WEEKEND') NOT NULL,
    `start_time` TIME(0) NOT NULL,
    `end_time` TIME(0) NOT NULL,
    `tier_label` VARCHAR(5) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `time_slots_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `station_categories` (
    `station_id` INTEGER NOT NULL,
    `category_id` INTEGER NOT NULL,
    `is_available` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`station_id`, `category_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_rates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `station_id` INTEGER NOT NULL,
    `option_id` INTEGER NOT NULL,
    `time_slot_id` INTEGER NULL,
    `price` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'NGN',
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `ad_rates_station_id_option_id_time_slot_id_effective_from_idx`(`station_id`, `option_id`, `time_slot_id`, `effective_from`),
    UNIQUE INDEX `ad_rates_station_id_option_id_time_slot_id_effective_from_key`(`station_id`, `option_id`, `time_slot_id`, `effective_from`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `alcohol_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `station_id` INTEGER NULL,
    `window_start` TIME(0) NOT NULL,
    `window_end` TIME(0) NOT NULL,
    `charge_as_slot` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `surcharges` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `percent` DECIMAL(5, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `surcharges_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `volume_discounts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `min_amount` DECIMAL(14, 2) NOT NULL,
    `max_amount` DECIMAL(14, 2) NULL,
    `percent` DECIMAL(5, 2) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_settings` (
    `code` VARCHAR(20) NOT NULL,
    `percent` DECIMAL(5, 2) NOT NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `radio_bookings` (
    `id` VARCHAR(191) NOT NULL,
    `campaign_id` VARCHAR(191) NOT NULL,
    `station_id` INTEGER NOT NULL,
    `category_id` INTEGER NOT NULL,
    `option_id` INTEGER NOT NULL,
    `time_slot_id` INTEGER NULL,
    `air_date` DATE NOT NULL,
    `air_time` VARCHAR(5) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `is_alcoholic` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('IN_REVIEW', 'APPROVED', 'AWAITING_PAYMENT', 'PAID', 'CANCELLED', 'REJECTED') NOT NULL DEFAULT 'IN_REVIEW',
    `rejection_reason` TEXT NULL,
    `unit_price` DECIMAL(14, 2) NOT NULL,
    `subtotal` DECIMAL(14, 2) NOT NULL,
    `surcharge_total` DECIMAL(14, 2) NOT NULL,
    `discount_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `discount_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `vat_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `vat_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `levy_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `levy_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'NGN',
    `surcharges_json` TEXT NOT NULL,
    `rate_snapshot_json` TEXT NULL,
    `slot_was_alcohol_override` BOOLEAN NOT NULL DEFAULT false,
    `approved_at` DATETIME(3) NULL,
    `paid_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `radio_bookings_campaign_id_key`(`campaign_id`),
    INDEX `radio_bookings_status_idx`(`status`),
    INDEX `radio_bookings_station_id_idx`(`station_id`),
    INDEX `radio_bookings_air_date_idx`(`air_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ad_category_options` ADD CONSTRAINT `ad_category_options_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `ad_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `station_categories` ADD CONSTRAINT `station_categories_station_id_fkey` FOREIGN KEY (`station_id`) REFERENCES `radio_stations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `station_categories` ADD CONSTRAINT `station_categories_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `ad_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_rates` ADD CONSTRAINT `ad_rates_station_id_fkey` FOREIGN KEY (`station_id`) REFERENCES `radio_stations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_rates` ADD CONSTRAINT `ad_rates_option_id_fkey` FOREIGN KEY (`option_id`) REFERENCES `ad_category_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_rates` ADD CONSTRAINT `ad_rates_time_slot_id_fkey` FOREIGN KEY (`time_slot_id`) REFERENCES `time_slots`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `alcohol_rules` ADD CONSTRAINT `alcohol_rules_station_id_fkey` FOREIGN KEY (`station_id`) REFERENCES `radio_stations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `alcohol_rules` ADD CONSTRAINT `alcohol_rules_charge_as_slot_fkey` FOREIGN KEY (`charge_as_slot`) REFERENCES `time_slots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `radio_bookings` ADD CONSTRAINT `radio_bookings_campaign_id_fkey` FOREIGN KEY (`campaign_id`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `radio_bookings` ADD CONSTRAINT `radio_bookings_station_id_fkey` FOREIGN KEY (`station_id`) REFERENCES `radio_stations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `radio_bookings` ADD CONSTRAINT `radio_bookings_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `ad_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `radio_bookings` ADD CONSTRAINT `radio_bookings_option_id_fkey` FOREIGN KEY (`option_id`) REFERENCES `ad_category_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `radio_bookings` ADD CONSTRAINT `radio_bookings_time_slot_id_fkey` FOREIGN KEY (`time_slot_id`) REFERENCES `time_slots`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

