-- Optional PostGIS spatial geometry & GiST index setup.
-- Run after Alembic migrations complete and authentic coordinate records are loaded.

ALTER TABLE accident_records
    ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326);

UPDATE accident_records
SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE geometry_precision = 'exact'
  AND latitude IS NOT NULL
  AND longitude IS NOT NULL
  AND geom IS NULL;

CREATE INDEX IF NOT EXISTS ix_accident_records_geom_gist
    ON accident_records USING GIST (geom);

ALTER TABLE hotspot_zones
    ADD COLUMN IF NOT EXISTS center_geom geometry(Point, 4326);

UPDATE hotspot_zones
SET center_geom = ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)
WHERE center_geom IS NULL;

CREATE INDEX IF NOT EXISTS ix_hotspot_zones_center_geom_gist
    ON hotspot_zones USING GIST (center_geom);

-- Reference reproducible clustering query (example: eps ~ 500m, minpoints = 5):
-- SELECT id, ST_ClusterDBSCAN(ST_Transform(geom, 3857), eps := 500, minpoints := 5) OVER () AS cluster_id
-- FROM accident_records
-- WHERE geometry_precision = 'exact' AND geom IS NOT NULL;
