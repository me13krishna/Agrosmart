-- AgroSmart Supabase PostgreSQL Schema
-- Migrated from data/agriculture.csv (2,500 rows) and data/agriculture_original_100.csv (100 rows)

create table if not exists public.sensor_readings (
  entry_id integer primary key,
  recorded_at timestamptz not null,
  environment_humidity double precision not null,
  environment_light_intensity double precision not null,
  environment_temperature double precision not null,
  soil_moisture double precision not null,
  soil_temperature double precision not null,
  soil_ph double precision not null,
  solar_panel_battery_voltage double precision not null,
  water_tds double precision not null,
  environment_humidity_source_at timestamptz not null,
  soil_type text not null,
  data_origin text not null
);

create index if not exists idx_sensor_readings_soil_type
  on public.sensor_readings (soil_type);

create index if not exists idx_sensor_readings_data_origin
  on public.sensor_readings (data_origin);

grant usage on schema public to anon, authenticated;
grant select on public.sensor_readings to anon, authenticated;

alter table public.sensor_readings enable row level security;

drop policy if exists "Allow public read access to sensor_readings" on public.sensor_readings;
create policy "Allow public read access to sensor_readings"
  on public.sensor_readings
  for select
  to anon, authenticated
  using (true);
