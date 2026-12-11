process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://unused';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'unused';
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const { buildOpenApi } = require('../src/docs/openapi');

const spec = buildOpenApi();
fs.writeFileSync(path.join(__dirname, '..', 'openapi.yaml'), YAML.stringify(spec));
fs.writeFileSync(path.join(__dirname, '..', 'openapi.json'), JSON.stringify(spec, null, 2));
console.log('Wrote openapi.yaml and openapi.json');