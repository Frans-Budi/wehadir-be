GRANT ALL PRIVILEGES ON *.* TO 'absensi'@'%';
FLUSH PRIVILEGES;

-- Per-service write owners (single-writer discipline)
CREATE USER IF NOT EXISTS 'svc_auth'@'%' IDENTIFIED BY 'svc_auth';
CREATE USER IF NOT EXISTS 'svc_hr'@'%' IDENTIFIED BY 'svc_hr';
CREATE USER IF NOT EXISTS 'svc_attendance'@'%' IDENTIFIED BY 'svc_attendance';

-- auth-service owns: user, session, account, verification, pending_registrations
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`user` TO 'svc_auth'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`session` TO 'svc_auth'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`account` TO 'svc_auth'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`verification` TO 'svc_auth'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`pending_registrations` TO 'svc_auth'@'%';
-- Read exception: company name lookup for the auth contract response.
GRANT SELECT ON absensi.`companies` TO 'svc_auth'@'%';

-- hr-service owns: companies, employees
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`companies` TO 'svc_hr'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`employees` TO 'svc_hr'@'%';

GRANT SELECT, DELETE ON absensi.`attendance` TO 'svc_hr'@'%';
GRANT SELECT, DELETE ON absensi.`leave_requests` TO 'svc_hr'@'%';
GRANT SELECT, DELETE ON absensi.`attendance_corrections` TO 'svc_hr'@'%';

-- attendance-service (future) owns: attendance, leave_requests, attendance_corrections
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`attendance` TO 'svc_attendance'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`leave_requests` TO 'svc_attendance'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON absensi.`attendance_corrections` TO 'svc_attendance'@'%';
GRANT SELECT ON absensi.`companies` TO 'svc_attendance'@'%';

-- audit_events: insert for every service; SELECT for Prisma's create round-trip
GRANT SELECT, INSERT ON absensi.`audit_events` TO 'svc_auth'@'%';
GRANT SELECT, INSERT ON absensi.`audit_events` TO 'svc_hr'@'%';
GRANT SELECT, INSERT ON absensi.`audit_events` TO 'svc_attendance'@'%';

FLUSH PRIVILEGES;
