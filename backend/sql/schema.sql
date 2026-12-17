CREATE TABLE users (
	id SERIAL NOT NULL,
	name VARCHAR(100) NOT NULL,
	phone VARCHAR(10) NOT NULL,
	password_hash VARCHAR NOT NULL,
	role VARCHAR DEFAULT 'farmer' NOT NULL,
	PRIMARY KEY (id),
	CHECK (role IN ('farmer','admin')),
	UNIQUE (phone)
);

CREATE TABLE procurement_centers (
	id SERIAL NOT NULL,
	name VARCHAR NOT NULL,
	district VARCHAR NOT NULL,
	state VARCHAR NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (name)
);

CREATE TABLE slots (
	id SERIAL NOT NULL,
	center_id INTEGER NOT NULL,
	starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
	ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
	capacity INTEGER NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (center_id, starts_at),
	CHECK (capacity > 0 AND ends_at > starts_at),
	FOREIGN KEY(center_id) REFERENCES procurement_centers (id)
);

CREATE TABLE bookings (
	id SERIAL NOT NULL,
	slot_id INTEGER NOT NULL,
	farmer_id INTEGER NOT NULL,
	token INTEGER NOT NULL,
	crops VARCHAR(60)[] DEFAULT '{}' NOT NULL,
	procurement_status VARCHAR DEFAULT 'waiting' NOT NULL,
	payment_status VARCHAR DEFAULT 'pending' NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (slot_id, token),
	CHECK (token > 0),
	CHECK (procurement_status IN ('waiting','called','accepted','rejected','cancelled','missed','expired')),
	CHECK (payment_status IN ('pending','paid')),
	FOREIGN KEY(slot_id) REFERENCES slots (id),
	FOREIGN KEY(farmer_id) REFERENCES users (id)
);

CREATE UNIQUE INDEX active_farmer_slot ON bookings(slot_id, farmer_id)
    WHERE procurement_status <> 'cancelled';

CREATE INDEX ix_bookings_farmer_id ON bookings (farmer_id);

CREATE TABLE notifications (
	id SERIAL NOT NULL,
	user_id INTEGER NOT NULL,
	booking_id INTEGER NOT NULL,
	message VARCHAR NOT NULL,
	is_read BOOLEAN DEFAULT 'false' NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id),
	FOREIGN KEY(booking_id) REFERENCES bookings (id)
);

CREATE INDEX ix_notifications_user_id ON notifications (user_id);

ALTER TABLE procurement_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
