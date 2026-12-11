"""Use DECIMAL(14, 2) for stock_rate and stock_value to prevent float rounding loss

Revision ID: 0002_decimal_stock
Revises: 0001_stock_mgmt
Create Date: 2026-12-11 13:55:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "0002_decimal_stock"
down_revision = "0001_stock_mgmt"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("products", schema=None) as batch_op:
        batch_op.alter_column(
            "stock_rate",
            existing_type=sa.Float(),
            type_=sa.Numeric(precision=14, scale=2),
            existing_nullable=False,
            existing_server_default="0",
            server_default="0.00",
        )
        batch_op.alter_column(
            "stock_value",
            existing_type=sa.Float(),
            type_=sa.Numeric(precision=14, scale=2),
            existing_nullable=False,
            existing_server_default="0",
            server_default="0.00",
        )

    op.execute(
        sa.text(
            "UPDATE products SET stock_value = ROUND(COALESCE(quantity, 0) * COALESCE(stock_rate, 0), 2)"
        )
    )


def downgrade():
    with op.batch_alter_table("products", schema=None) as batch_op:
        batch_op.alter_column(
            "stock_value",
            existing_type=sa.Numeric(precision=14, scale=2),
            type_=sa.Float(),
            existing_nullable=False,
            existing_server_default="0.00",
            server_default="0",
        )
        batch_op.alter_column(
            "stock_rate",
            existing_type=sa.Numeric(precision=14, scale=2),
            type_=sa.Float(),
            existing_nullable=False,
            existing_server_default="0.00",
            server_default="0",
        )
