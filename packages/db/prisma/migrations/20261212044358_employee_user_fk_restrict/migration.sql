-- DropForeignKey
ALTER TABLE `user` DROP FOREIGN KEY `user_employeeId_fkey`;

-- AddForeignKey
ALTER TABLE `user` ADD CONSTRAINT `user_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
