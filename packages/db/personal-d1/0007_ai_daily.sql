-- One aggregate per UTC day across models and edge locations. No applicant data.
CREATE TABLE ai_daily_usage (
  day TEXT PRIMARY KEY NOT NULL,
  calls INTEGER NOT NULL CHECK (calls > 0)
);
