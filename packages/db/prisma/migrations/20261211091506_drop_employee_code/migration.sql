-- Employee codes dropped from the data model (owner decision, 2026-12-11).
-- employees.companyId no longer has a natural display code; the composite
-- unique (companyId, employeeCode) is removed and the companyId FK is
-- re-pointed to uq_employee_company_email.

-- DropForeignKey (backed by the composite index being removed)
ALTER TABLE `employees` DROP FOREIGN KEY `employees_companyId_fkey`;

-- DropIndex
DROP INDEX `uq_employee_company_code` ON `employees`;

-- AlterTable
ALTER TABLE `employees` DROP COLUMN `employeeCode`;

-- AddForeignKey (restores the declared relation; uq_employee_company_email backs the index requirement)
ALTER TABLE `employees` ADD CONSTRAINT `employees_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
