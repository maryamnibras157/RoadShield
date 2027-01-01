"""Enable PostGIS extension and add GeoAlchemy2 spatial columns with GiST indexes.

Revision ID: 0007_add_postgis_geometry_cols
Revises: 0006_dataset_provenance_fields
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
from geoalchemy2 import Geometry
import sqlalchemy as sa

revision: str = "0007_add_postgis_geometry_cols"
down_revision: Union[str, None] = "0006_dataset_provenance_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis;")

    op.add_column(
        "accident_records",
        sa.Column(
            "geom",
            Geometry(geometry_type="POINT", srid=4326, spatial_index=False),
            nullable=True,
        ),
    )
    op.execute(
        """
        UPDATE accident_records
        SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
        WHERE geometry_precision = 'exact'
          AND latitude IS NOT NULL
          AND longitude IS NOT NULL
          AND geom IS NULL;
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_accident_records_geom_gist "
        "ON accident_records USING GIST (geom);"
    )

    op.add_column(
        "hotspot_zones",
        sa.Column(
            "center_geom",
            Geometry(geometry_type="POINT", srid=4326, spatial_index=False),
            nullable=True,
        ),
    )
    op.execute(
        """
        UPDATE hotspot_zones
        SET center_geom = ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)
        WHERE center_geom IS NULL;
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_hotspot_zones_center_geom_gist "
        "ON hotspot_zones USING GIST (center_geom);"
    )

    op.add_column(
        "hotspot_zones",
        sa.Column(
            "boundary_geom",
            Geometry(geometry_type="GEOMETRY", srid=4326, spatial_index=False),
            nullable=True,
        ),
    )
    op.execute(
        """
        UPDATE hotspot_zones
        SET boundary_geom = ST_SetSRID(ST_GeomFromGeoJSON(boundary_geojson), 4326)
        WHERE boundary_geojson IS NOT NULL
          AND boundary_geom IS NULL;
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_hotspot_zones_boundary_geom_gist "
        "ON hotspot_zones USING GIST (boundary_geom);"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_hotspot_zones_boundary_geom_gist;")
    op.drop_column("hotspot_zones", "boundary_geom")
    op.execute("DROP INDEX IF EXISTS ix_hotspot_zones_center_geom_gist;")
    op.drop_column("hotspot_zones", "center_geom")
    op.execute("DROP INDEX IF EXISTS ix_accident_records_geom_gist;")
    op.drop_column("accident_records", "geom")
