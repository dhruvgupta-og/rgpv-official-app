-- One table holds every collection that used to live in Firestore.
-- Each row is one document: its collection name, its id, and its fields as JSON.
CREATE TABLE IF NOT EXISTS documents (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);

-- Indexes for the fields the API filters or sorts on.
CREATE INDEX IF NOT EXISTS idx_documents_subject ON documents (collection, json_extract(data, '$."subjectId"'));
CREATE INDEX IF NOT EXISTS idx_documents_branch ON documents (collection, json_extract(data, '$."branchId"'));
CREATE INDEX IF NOT EXISTS idx_documents_device ON documents (collection, json_extract(data, '$."deviceId"'));
CREATE INDEX IF NOT EXISTS idx_documents_event ON documents (collection, json_extract(data, '$."eventId"'));
CREATE INDEX IF NOT EXISTS idx_documents_session ON documents (collection, json_extract(data, '$."sessionId"'));
CREATE INDEX IF NOT EXISTS idx_documents_token_hash ON documents (collection, json_extract(data, '$."tokenHash"'));
CREATE INDEX IF NOT EXISTS idx_documents_created ON documents (collection, json_extract(data, '$."createdAt"'));
