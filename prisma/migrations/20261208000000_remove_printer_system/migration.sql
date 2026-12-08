-- Remove printer system tables (PrinterProfile, PrintJob, PrintAgent, PrintAgentPairingCode)
-- Browser-native window.print() replaces all direct printer connectivity.

DROP TABLE IF EXISTS "print_agent_pairing_codes";
DROP TABLE IF EXISTS "print_jobs";
DROP TABLE IF EXISTS "printer_profiles";
DROP TABLE IF EXISTS "print_agents";

-- Drop enums (order matters: tables must be dropped first)
DROP TYPE IF EXISTS "PrintAgentStatus";
DROP TYPE IF EXISTS "PrintJobStatus";
DROP TYPE IF EXISTS "PrintJobDocumentType";
DROP TYPE IF EXISTS "PrinterConnectionStatus";
DROP TYPE IF EXISTS "PrinterConnectionType";
