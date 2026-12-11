from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from sqlalchemy import event
from app import db


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)

    product_code = db.Column(db.String(50), unique=True, nullable=True, index=True)
    name = db.Column(db.String(100), nullable=False)
    model = db.Column(db.String(100))
    type = db.Column(db.String(100))
    watts = db.Column(db.Float)

    stock_group_id = db.Column(
        db.Integer,
        db.ForeignKey("stock_groups.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    unit = db.Column(db.String(30), nullable=False, default="NOS", server_default="NOS")

    buy_price = db.Column(db.Float, nullable=False)
    sell_price = db.Column(db.Float, nullable=False)
    stock_rate = db.Column(db.Numeric(14, 2), nullable=False, default=0, server_default="0.00")
    quantity = db.Column(db.Integer, nullable=False)

    profit_percent = db.Column(db.Float)
    amount = db.Column(db.Float)
    stock_value = db.Column(db.Numeric(14, 2), nullable=False, default=0, server_default="0.00")

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    stock_group_obj = db.relationship("StockGroup", back_populates="products")
    movements = db.relationship(
        "StockMovement",
        back_populates="product",
        lazy=True,
        cascade="all, delete-orphan",
    )

    def calculate_values(self):
        """Recalculate profit_percent, sales amount, and inventory stock_value."""
        buy = float(self.buy_price or 0)
        sell = float(self.sell_price or 0)
        qty = int(self.quantity or 0)
        rate_dec = Decimal(str(self.stock_rate or 0)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

        if buy > 0:
            self.profit_percent = round(((sell - buy) / buy) * 100, 2)
        else:
            self.profit_percent = 0

        self.amount = round(sell * qty, 2)
        self.stock_rate = rate_dec
        self.stock_value = (rate_dec * Decimal(qty)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    def to_dict(self):
        qty = int(self.quantity or 0)
        rate = float(self.stock_rate or 0)
        stock_val = (
            float(self.stock_value)
            if self.stock_value is not None
            else round(qty * rate, 2)
        )
        return {
            "id": self.id,
            "productCode": self.product_code or "",
            "name": self.name,
            "model": self.model,
            "type": self.type,
            "watts": self.watts,
            "stockGroupId": self.stock_group_id,
            "stockGroupName": self.stock_group_obj.name if self.stock_group_obj else "",
            "unit": self.unit or "NOS",
            "buyPrice": self.buy_price,
            "sellPrice": self.sell_price,
            "stockRate": round(rate, 2),
            "quantity": qty,
            "profitPercent": self.profit_percent,
            "amount": self.amount,
            "stockValue": round(stock_val, 2),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


@event.listens_for(Product, "before_insert")
@event.listens_for(Product, "before_update")
def _sync_product_fields(mapper, connection, target):
    """Keep unit, blank product codes, and stock_value consistent across all callers."""
    if target.product_code is not None:
        cleaned_code = str(target.product_code).strip()
        target.product_code = cleaned_code or None
    target.unit = (str(target.unit).strip().upper() if target.unit else "NOS") or "NOS"
    target.stock_rate = Decimal(str(target.stock_rate or 0)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    target.calculate_values()
