INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid(), 'dashboard.read', 'Read administrative dashboard overview')
ON CONFLICT ("key") DO UPDATE
SET "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" AS role
JOIN "Permission" AS permission ON permission."key" = 'dashboard.read'
WHERE role."name" = 'ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
