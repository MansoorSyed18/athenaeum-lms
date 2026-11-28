-- ============================================================================
-- LIBRARY MANAGEMENT SYSTEM - ORACLE DEDICATED USER SETUP
-- File: database/oracle/setup_user.sql
-- Run as SYSDBA on your PDB (e.g., FREEPDB1 or XEPDB1):
--   sql sys/<SYS_PASSWORD>@localhost:1521/FREEPDB1 as sysdba @database/oracle/setup_user.sql <APP_PASSWORD>
-- ============================================================================

SET VERIFY OFF
SET ECHO OFF
DEFINE app_pass = '&1'

ALTER SESSION SET CONTAINER = FREEPDB1;

CREATE USER LIBRARY_APP IDENTIFIED BY "&app_pass"
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

GRANT CREATE SESSION,
      CREATE TABLE,
      CREATE VIEW,
      CREATE PROCEDURE,
      CREATE TRIGGER,
      CREATE SEQUENCE
TO library_app;

COMMIT;
