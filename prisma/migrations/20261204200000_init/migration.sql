-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` VARCHAR(30) NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `ownerName` VARCHAR(120) NULL,
    `location` VARCHAR(190) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'KES',
    `budget` DECIMAL(19, 2) NOT NULL DEFAULT 0,
    `highValueThreshold` DECIMAL(19, 2) NOT NULL DEFAULT 100000,
    `timeZone` VARCHAR(60) NOT NULL DEFAULT 'Africa/Nairobi',
    `isDemo` BOOLEAN NOT NULL DEFAULT false,
    `activePhaseId` VARCHAR(30) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Project_ownerId_idx`(`ownerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ConstructionPhase` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `order` INTEGER NOT NULL,
    `budget` DECIMAL(19, 2) NULL,
    `progress` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD') NOT NULL DEFAULT 'NOT_STARTED',
    `notes` TEXT NULL,
    `archivedAt` DATETIME(3) NULL,
    `startDate` DATE NULL,
    `expectedEndDate` DATE NULL,
    `actualEndDate` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ConstructionPhase_projectId_archivedAt_order_idx`(`projectId`, `archivedAt`, `order`),
    INDEX `ConstructionPhase_projectId_id_idx`(`projectId`, `id`),
    UNIQUE INDEX `ConstructionPhase_projectId_order_key`(`projectId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Supplier` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `contact` VARCHAR(120) NULL,
    `phone` VARCHAR(40) NULL,
    `notes` TEXT NULL,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Supplier_projectId_name_idx`(`projectId`, `name`),
    INDEX `Supplier_projectId_archivedAt_idx`(`projectId`, `archivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MaterialDelivery` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `phaseId` VARCHAR(30) NOT NULL,
    `supplierId` VARCHAR(30) NULL,
    `date` DATE NOT NULL,
    `material` VARCHAR(160) NOT NULL,
    `quantity` DECIMAL(19, 4) NOT NULL,
    `unit` VARCHAR(40) NOT NULL,
    `unitCost` DECIMAL(19, 2) NOT NULL,
    `notes` TEXT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `MaterialDelivery_projectId_date_idx`(`projectId`, `date`),
    INDEX `MaterialDelivery_projectId_phaseId_date_idx`(`projectId`, `phaseId`, `date`),
    INDEX `MaterialDelivery_projectId_supplierId_date_idx`(`projectId`, `supplierId`, `date`),
    INDEX `MaterialDelivery_projectId_material_idx`(`projectId`, `material`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Expense` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `phaseId` VARCHAR(30) NULL,
    `date` DATE NOT NULL,
    `description` VARCHAR(190) NOT NULL,
    `category` ENUM('LABOUR', 'TRANSPORT', 'EQUIPMENT_HIRE', 'PROFESSIONAL_FEES', 'APPROVALS_PERMITS', 'WATER', 'ELECTRICITY', 'SECURITY', 'FOOD_REFRESHMENTS', 'WASTE_DISPOSAL', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `customCategory` VARCHAR(100) NULL,
    `amount` DECIMAL(19, 2) NOT NULL,
    `payee` VARCHAR(160) NULL,
    `notes` TEXT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Expense_projectId_date_idx`(`projectId`, `date`),
    INDEX `Expense_projectId_phaseId_date_idx`(`projectId`, `phaseId`, `date`),
    INDEX `Expense_projectId_category_date_idx`(`projectId`, `category`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MaterialPayment` (
    `id` VARCHAR(30) NOT NULL,
    `deliveryId` VARCHAR(30) NOT NULL,
    `date` DATE NOT NULL,
    `amount` DECIMAL(19, 2) NOT NULL,
    `reference` VARCHAR(120) NULL,
    `notes` VARCHAR(500) NULL,
    `idempotencyKey` VARCHAR(100) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MaterialPayment_idempotencyKey_key`(`idempotencyKey`),
    INDEX `MaterialPayment_deliveryId_date_idx`(`deliveryId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExpensePayment` (
    `id` VARCHAR(30) NOT NULL,
    `expenseId` VARCHAR(30) NOT NULL,
    `date` DATE NOT NULL,
    `amount` DECIMAL(19, 2) NOT NULL,
    `reference` VARCHAR(120) NULL,
    `notes` VARCHAR(500) NULL,
    `idempotencyKey` VARCHAR(100) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ExpensePayment_idempotencyKey_key`(`idempotencyKey`),
    INDEX `ExpensePayment_expenseId_date_idx`(`expenseId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProgressUpdate` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `phaseId` VARCHAR(30) NOT NULL,
    `progress` DECIMAL(5, 2) NOT NULL,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD') NOT NULL,
    `note` VARCHAR(500) NULL,
    `updatedById` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProgressUpdate_projectId_createdAt_idx`(`projectId`, `createdAt`),
    INDEX `ProgressUpdate_phaseId_createdAt_idx`(`phaseId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditEvent` (
    `id` VARCHAR(30) NOT NULL,
    `projectId` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `action` VARCHAR(80) NOT NULL,
    `entity` VARCHAR(50) NOT NULL,
    `entityId` VARCHAR(30) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditEvent_projectId_createdAt_idx`(`projectId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ConstructionPhase` ADD CONSTRAINT `ConstructionPhase_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Supplier` ADD CONSTRAINT `Supplier_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaterialDelivery` ADD CONSTRAINT `MaterialDelivery_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaterialDelivery` ADD CONSTRAINT `MaterialDelivery_phaseId_fkey` FOREIGN KEY (`phaseId`) REFERENCES `ConstructionPhase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaterialDelivery` ADD CONSTRAINT `MaterialDelivery_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `Supplier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Expense` ADD CONSTRAINT `Expense_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Expense` ADD CONSTRAINT `Expense_phaseId_fkey` FOREIGN KEY (`phaseId`) REFERENCES `ConstructionPhase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaterialPayment` ADD CONSTRAINT `MaterialPayment_deliveryId_fkey` FOREIGN KEY (`deliveryId`) REFERENCES `MaterialDelivery`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExpensePayment` ADD CONSTRAINT `ExpensePayment_expenseId_fkey` FOREIGN KEY (`expenseId`) REFERENCES `Expense`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProgressUpdate` ADD CONSTRAINT `ProgressUpdate_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProgressUpdate` ADD CONSTRAINT `ProgressUpdate_phaseId_fkey` FOREIGN KEY (`phaseId`) REFERENCES `ConstructionPhase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditEvent` ADD CONSTRAINT `AuditEvent_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
