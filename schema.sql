CREATE TABLE entry_sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL, desk TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, demo_day TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX entry_expiry ON entry_sessions (expires);
--> statement-breakpoint
CREATE TABLE entry_attempts (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX entry_attempt_expiry ON entry_attempts (expires);
