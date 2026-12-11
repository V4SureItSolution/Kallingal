from datetime import datetime
from typing import TYPE_CHECKING
from sqlalchemy.orm import Mapped, relationship
from app import db

if TYPE_CHECKING:
    from app.models.product import Product


class StockGroup(db.Model):
    """Stock group categorization for products (e.g., DINING TABLE, TV STAND)."""

    __tablename__ = "stock_groups"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False, index=True)
    description = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    products: Mapped[list["Product"]] = relationship(
        "Product", back_populates="stock_group_obj", lazy=True
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description or "",
            "productCount": len(self.products) if self.products is not None else 0,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
