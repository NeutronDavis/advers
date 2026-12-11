-- AlterTable
ALTER TABLE `User` ADD COLUMN `privacyAcceptedAt` DATETIME(3) NULL,
    ADD COLUMN `privacyVersion` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `LegalAcceptance` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `document` ENUM('TERMS', 'PRIVACY') NOT NULL,
    `version` VARCHAR(191) NOT NULL,
    `source` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `acceptedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LegalAcceptance_userId_document_idx`(`userId`, `document`),
    INDEX `LegalAcceptance_document_version_idx`(`document`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `LegalAcceptance` ADD CONSTRAINT `LegalAcceptance_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: accounts created before privacy versioning are treated as having
-- accepted the current Privacy Policy version so they are not shown a gate for
-- a document they were never presented with.
UPDATE `User`
SET `privacyVersion` = '1.0',
    `privacyAcceptedAt` = COALESCE(`termsAcceptedAt`, `createdAt`)
WHERE `privacyVersion` IS NULL;
