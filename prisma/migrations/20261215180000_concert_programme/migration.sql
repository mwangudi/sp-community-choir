-- AlterTable
ALTER TABLE `Concert` ADD COLUMN `programmeNote` TEXT NULL,
    ADD COLUMN `showProgramme` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `ConcertSong` (
    `id` VARCHAR(191) NOT NULL,
    `concertId` VARCHAR(191) NOT NULL,
    `song` VARCHAR(191) NOT NULL,
    `credit` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `songSlug` VARCHAR(191) NULL,

    INDEX `ConcertSong_concertId_idx`(`concertId`),
    INDEX `ConcertSong_songSlug_idx`(`songSlug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ConcertSong` ADD CONSTRAINT `ConcertSong_concertId_fkey` FOREIGN KEY (`concertId`) REFERENCES `Concert`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ConcertSong` ADD CONSTRAINT `ConcertSong_songSlug_fkey` FOREIGN KEY (`songSlug`) REFERENCES `Song`(`slug`) ON DELETE SET NULL ON UPDATE CASCADE;

