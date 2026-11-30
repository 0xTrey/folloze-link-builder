CREATE INDEX CONCURRENTLY IF NOT EXISTS link_sessions_expires_at_idx
  ON link_sessions (expires_at);
