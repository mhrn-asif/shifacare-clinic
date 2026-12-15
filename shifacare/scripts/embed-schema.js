// Embeds schema.sql into lib/schema-sql.js so serverless bundles never depend on reading files at runtime.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const sql = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
fs.writeFileSync(
  path.join(root, 'lib', 'schema-sql.js'),
  `// AUTO-GENERATED from schema.sql by scripts/embed-schema.js — do not edit.\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`
);
console.log('schema.sql embedded into lib/schema-sql.js');
