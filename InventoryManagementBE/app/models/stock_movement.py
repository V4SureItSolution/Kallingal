from datetime import datetime
from app import db


class StockMovement(db.Model):
    """Tracks quantity changes per product for date-range closing stock reporting."""

    __tablename__ = "stock_movements"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(
        db.Integer,
        db.ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    change_qty = db.Column(db.Integer, nullable=False)
    balance_after = db.Column(db.Integer, nullable=False)
    movement_type = db.Column(db.String(50), nullable=False, default="adjustment")
    reference = db.Column(db.String(100), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)

    product = db.relationship("Product", back_populates="movements")

    def to_dict(self):
        return {
            "id": self.id,
            "productId": self.product_id,
            "changeQty": self.change_qty,
            "balanceAfter": self.balance_after,
            "movementType": self.movement_type,
            "reference": self.reference or "",
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


def record_stock_movement(product, change_qty, movement_type, reference=None, created_at=None):
    """Append a stock movement record when product quantity is initialized or changed."""
    if product is None or product.id is None:
        return None
    if movement_type != "opening" and change_qty == 0:
        return None

    movement = StockMovement(
        product_id=product.id,
        change_qty=int(change_qty),
        balance_after=int(product.quantity or 0),
        movement_type=movement_type,
        reference=reference,
        created_at=created_at or datetime.utcnow(),
    )
    db.session.add(movement)
    return movement
