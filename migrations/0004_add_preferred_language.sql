-- Migration 0004: Add nullable preferred_language column to users table
-- Stores the user's preferred UI language ('en', 'fr', or 'es').

ALTER TABLE users ADD COLUMN preferred_language TEXT;
