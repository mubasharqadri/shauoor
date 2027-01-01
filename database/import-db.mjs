// The former importer could execute DROP statements against populated databases.
console.error("This legacy importer is disabled for safety. Use npm run db:provision -- --demo against a new empty database; see PRODUCTION_READINESS.md.");
process.exitCode=1;
