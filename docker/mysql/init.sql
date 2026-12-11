-- Runs once on a fresh MySQL volume (docker-entrypoint-initdb.d).
-- Grants the app user the privileges Prisma Migrate needs to create and drop
-- the shadow database during `prisma migrate dev`.
GRANT ALL PRIVILEGES ON *.* TO 'absensi'@'%';
FLUSH PRIVILEGES;
