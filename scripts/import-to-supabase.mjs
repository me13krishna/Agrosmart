import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const SOURCES = [
  {
    file: path.join(rootDir, 'data', 'agriculture_original_100.csv'),
    defaultOrigin: 'HISTORICAL ORIGINAL - supplied historical field observations',
  },
  {
    file: path.join(rootDir, 'data', 'agriculture.csv'),
    defaultOrigin: null,
  },
];

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && inQuotes && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((v) => v.trim() !== '')) rows.push(row);
  }
  return rows;
}

function mapCsvRecords() {
  const records = [];

  for (const source of SOURCES) {
    const raw = fs.readFileSync(source.file, 'utf8');
    const parsed = parseCSV(raw);
    const header = parsed.shift().map((h) => h.trim());

    for (const cells of parsed) {
      const row = Object.fromEntries(header.map((h, idx) => [h, cells[idx] ?? '']));
      records.push({
        entry_id: Number.parseInt(row['entry_id'], 10),
        recorded_at: row['timestamp'],
        environment_humidity: Number.parseFloat(row['Environment Humidity']),
        environment_light_intensity: Number.parseFloat(row['Environment Light Intensity']),
        environment_temperature: Number.parseFloat(row['Environment Temperature']),
        soil_moisture: Number.parseFloat(row['Soil Moisture']),
        soil_temperature: Number.parseFloat(row['Soil Temperature']),
        soil_ph: Number.parseFloat(row['Soil pH']),
        solar_panel_battery_voltage: Number.parseFloat(row['Solar Panel Battery Voltage']),
        water_tds: Number.parseFloat(row['Water TDS']),
        environment_humidity_source_at: row['Environment Humidity source timestamp'],
        soil_type: row['Soil Type (Synthetic Random - Not Verified)'],
        data_origin: row['Data Origin'] || source.defaultOrigin,
      });
    }
  }

  return records;
}

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function generateSeedSql(records, outputPath) {
  const columns = [
    'entry_id',
    'recorded_at',
    'environment_humidity',
    'environment_light_intensity',
    'environment_temperature',
    'soil_moisture',
    'soil_temperature',
    'soil_ph',
    'solar_panel_battery_voltage',
    'water_tds',
    'environment_humidity_source_at',
    'soil_type',
    'data_origin',
  ];

  const lines = [
    '-- AgroSmart Seed Data (generated from data/agriculture_original_100.csv and data/agriculture.csv)',
    `-- Total rows: ${records.length}`,
    '',
  ];

  const batchSize = 500;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    lines.push(`insert into public.sensor_readings (${columns.join(', ')}) values`);
    const valueLines = batch.map((r, idx) => {
      const values = [
        r.entry_id,
        sqlString(r.recorded_at),
        r.environment_humidity,
        r.environment_light_intensity,
        r.environment_temperature,
        r.soil_moisture,
        r.soil_temperature,
        r.soil_ph,
        r.solar_panel_battery_voltage,
        r.water_tds,
        sqlString(r.environment_humidity_source_at),
        sqlString(r.soil_type),
        sqlString(r.data_origin),
      ];
      const suffix = idx === batch.length - 1 ? '' : ',';
      return `  (${values.join(', ')})${suffix}`;
    });
    lines.push(...valueLines);
    lines.push('on conflict (entry_id) do nothing;');
    lines.push('');
  }

  fs.writeFileSync(outputPath, lines.join('\n'), 'utf8');
}

async function importViaRest(records) {
  const supabaseUrl = (process.env.SUPABASE_URL || 'https://gnjlzmqwhpvjayhsrkyd.supabase.co').replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable.');
  }

  const batchSize = 500;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const headers = {
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    };
    if (serviceRoleKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${serviceRoleKey}`;
    }
    const res = await fetch(`${supabaseUrl}/rest/v1/sensor_readings?on_conflict=entry_id`, {
      method: 'POST',
      headers,
      body: JSON.stringify(batch),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Batch ${i}-${i + batch.length - 1} failed (${res.status}): ${body}`);
    }
    console.log(`Uploaded rows ${i + 1}..${i + batch.length}`);
  }
}

const records = mapCsvRecords();

if (process.argv.includes('--sql')) {
  const outPath = path.join(rootDir, 'supabase', 'seed.sql');
  generateSeedSql(records, outPath);
  console.log(`Generated ${outPath} with ${records.length} rows.`);
} else {
  await importViaRest(records);
  console.log(`Imported ${records.length} rows into Supabase.`);
}
