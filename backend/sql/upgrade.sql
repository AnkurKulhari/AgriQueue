-- Run once on databases created before crop tracking and cancellation.
BEGIN;
ALTER TABLE bookings
    ADD COLUMN crops varchar(60)[] NOT NULL DEFAULT '{}',
    DROP CONSTRAINT bookings_procurement_status_check,
    DROP CONSTRAINT bookings_slot_id_farmer_id_key,
    ADD CHECK (procurement_status IN ('waiting','called','accepted','rejected','cancelled','missed','expired'));
CREATE UNIQUE INDEX active_farmer_slot ON bookings(slot_id, farmer_id)
    WHERE procurement_status <> 'cancelled';
COMMIT;
