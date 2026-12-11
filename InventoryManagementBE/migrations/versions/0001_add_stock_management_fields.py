"""Add stock groups, stock movements, and product stock management fields

Revision ID: 0001_stock_mgmt
Revises:
Create Date: 2026-12-11 13:20:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision = "0001_stock_mgmt"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "stock_groups" not in existing_tables:
        op.create_table(
            "stock_groups",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("description", sa.String(length=255), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_stock_groups_name"), "stock_groups", ["name"], unique=True)

    if "products" in existing_tables:
        existing_cols = {c["name"] for c in inspector.get_columns("products")}
        existing_indexes = {idx["name"] for idx in inspector.get_indexes("products")}
        existing_fks = {fk["name"] for fk in inspector.get_foreign_keys("products") if fk.get("name")}

        with op.batch_alter_table("products", schema=None) as batch_op:
            if "product_code" not in existing_cols:
                batch_op.add_column(sa.Column("product_code", sa.String(length=50), nullable=True))
            if "stock_group_id" not in existing_cols:
                batch_op.add_column(sa.Column("stock_group_id", sa.Integer(), nullable=True))
            if "unit" not in existing_cols:
                batch_op.add_column(
                    sa.Column("unit", sa.String(length=30), nullable=False, server_default="NOS")
                )
            if "stock_rate" not in existing_cols:
                batch_op.add_column(
                    sa.Column("stock_rate", sa.Float(), nullable=False, server_default="0")
                )
            if "stock_value" not in existing_cols:
                batch_op.add_column(
                    sa.Column("stock_value", sa.Float(), nullable=False, server_default="0")
                )
            if "updated_at" not in existing_cols:
                batch_op.add_column(sa.Column("updated_at", sa.DateTime(), nullable=True))

        # Add indexes and foreign keys idempotently outside batch_alter_table for MySQL compatibility
        if "ix_products_product_code" not in existing_indexes:
            op.create_index("ix_products_product_code", "products", ["product_code"], unique=True)
        if "ix_products_stock_group_id" not in existing_indexes:
            op.create_index("ix_products_stock_group_id", "products", ["stock_group_id"], unique=False)
        if "fk_products_stock_group_id" not in existing_fks:
            op.create_foreign_key(
                "fk_products_stock_group_id",
                "products",
                "stock_groups",
                ["stock_group_id"],
                ["id"],
                ondelete="SET NULL",
            )

        # Preserve existing products and ensure defaults are consistent
        op.execute(
            sa.text(
                "UPDATE products SET unit = 'NOS' WHERE unit IS NULL OR unit = ''"
            )
        )
        op.execute(
            sa.text(
                "UPDATE products SET stock_rate = 0 WHERE stock_rate IS NULL"
            )
        )
        op.execute(
            sa.text(
                "UPDATE products SET stock_value = ROUND(COALESCE(quantity, 0) * COALESCE(stock_rate, 0), 2)"
            )
        )

    if "stock_movements" not in existing_tables:
        op.create_table(
            "stock_movements",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("product_id", sa.Integer(), nullable=False),
            sa.Column("change_qty", sa.Integer(), nullable=False),
            sa.Column("balance_after", sa.Integer(), nullable=False),
            sa.Column("movement_type", sa.String(length=50), nullable=False),
            sa.Column("reference", sa.String(length=100), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_stock_movements_created_at"), "stock_movements", ["created_at"], unique=False
        )
        op.create_index(
            op.f("ix_stock_movements_product_id"), "stock_movements", ["product_id"], unique=False
        )


def downgrade():
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "stock_movements" in existing_tables:
        op.drop_index(op.f("ix_stock_movements_product_id"), table_name="stock_movements")
        op.drop_index(op.f("ix_stock_movements_created_at"), table_name="stock_movements")
        op.drop_table("stock_movements")

    if "products" in existing_tables:
        existing_cols = {c["name"] for c in inspector.get_columns("products")}
        existing_indexes = {idx["name"] for idx in inspector.get_indexes("products")}
        existing_fks = {fk["name"] for fk in inspector.get_foreign_keys("products") if fk.get("name")}

        if "fk_products_stock_group_id" in existing_fks:
            op.drop_constraint("fk_products_stock_group_id", "products", type_="foreignkey")
        if "ix_products_stock_group_id" in existing_indexes:
            op.drop_index("ix_products_stock_group_id", table_name="products")
        if "ix_products_product_code" in existing_indexes:
            op.drop_index("ix_products_product_code", table_name="products")

        with op.batch_alter_table("products", schema=None) as batch_op:
            for col in ("updated_at", "stock_value", "stock_rate", "unit", "stock_group_id", "product_code"):
                if col in existing_cols:
                    batch_op.drop_column(col)

    if "stock_groups" in existing_tables:
        op.drop_index(op.f("ix_stock_groups_name"), table_name="stock_groups")
        op.drop_table("stock_groups")
