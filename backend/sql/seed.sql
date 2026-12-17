-- Local demo only. All three accounts use MandiDemo#26.
BEGIN;
SET LOCAL TIME ZONE 'Asia/Kolkata';

INSERT INTO users(name, phone, role, password_hash)
SELECT name, phone, role, '$argon2id$v=19$m=65536,t=3,p=4$Us75cRXWfJMWxOch6h9umw$QDXo5eZYwQgzu4A5CoDBqx3szah5YjVx63T3N87jUTw'
FROM (VALUES
    ('Harpreet Kaur','9000000000','admin'),
    ('Gurpreet Singh','9000000001','farmer'),
    ('Sunita Devi','9000000002','farmer')
) AS demo(name, phone, role)
ON CONFLICT (phone) DO NOTHING;

INSERT INTO procurement_centers(name, district, state) VALUES
    ('Khanna Grain Market','Ludhiana','Punjab'),
    ('Karnal New Grain Market','Karnal','Haryana')
ON CONFLICT (name) DO NOTHING;

INSERT INTO slots(center_id, starts_at, ends_at, capacity)
SELECT id, current_date + day_offset + start_time,
       current_date + day_offset + start_time + interval '3 hours', 25
FROM procurement_centers
CROSS JOIN (VALUES (0),(1)) days(day_offset)
CROSS JOIN (VALUES (time '09:00'),(time '14:00')) shifts(start_time)
WHERE name IN ('Khanna Grain Market','Karnal New Grain Market')
ON CONFLICT (center_id, starts_at) DO NOTHING;
COMMIT;
