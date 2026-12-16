from datetime import date, datetime
from flask import Blueprint, jsonify, request
from sqlalchemy import func
from sqlalchemy.orm import joinedload

from app import db
from app.models.current_company import Company
from app.models.product import Product
from app.models.stock_group import StockGroup
from app.models.stock_movement import StockMovement

stock_group_bp = Blueprint("stock_group_bp", __name__)

DEFAULT_COMPANY = {
    "name": "Kallingal Timbers & Furniture",
    "address": "EP 17/445B, THUVAKKAD, PATHAPPIRIYAM PO, EDAVANNA, MANJERI, MALAPPURAM, KERALA 676123",
    "phone": "",
    "email": "furniturekallingal@gmail.com",
}


def _parse_date(value, fallback):
    """Parse YYYY-MM-DD date string or return fallback date."""
    if not value:
        return fallback
    try:
        return datetime.strptime(str(value).strip(), "%Y-%m-%d").date()
    except ValueError:
        return None


@stock_group_bp.route("/stock-groups", methods=["GET"])
def get_stock_groups():
    try:
        groups = StockGroup.query.order_by(StockGroup.name.asc()).all()
        return jsonify({
            "items": [group.to_dict() for group in groups],
            "total": len(groups),
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@stock_group_bp.route("/stock-groups", methods=["POST"])
def create_stock_group():
    try:
        data = request.get_json() or {}
        name = (data.get("name") or "").strip()
        description = (data.get("description") or "").strip()

        if not name:
            return jsonify({"error": "Stock group name is required"}), 400

        existing = StockGroup.query.filter(
            func.lower(StockGroup.name) == name.lower()
        ).first()
        if existing:
            return jsonify({"error": f"Stock group '{existing.name}' already exists"}), 400

        group = StockGroup(name=name, description=description or None)
        db.session.add(group)
        db.session.commit()
        return jsonify(group.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


@stock_group_bp.route("/stock-groups/<int:id>", methods=["PUT"])
def update_stock_group(id):
    try:
        group = StockGroup.query.get_or_404(id)
        data = request.get_json() or {}

        if "name" in data:
            name = (data.get("name") or "").strip()
            if not name:
                return jsonify({"error": "Stock group name is required"}), 400
            existing = StockGroup.query.filter(
                func.lower(StockGroup.name) == name.lower(),
                StockGroup.id != id,
            ).first()
            if existing:
                return jsonify({"error": f"Stock group '{existing.name}' already exists"}), 400
            group.name = name

        if "description" in data:
            description = (data.get("description") or "").strip()
            group.description = description or None

        db.session.commit()
        return jsonify(group.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


@stock_group_bp.route("/stock-groups/<int:id>", methods=["DELETE"])
def delete_stock_group(id):
    try:
        group = StockGroup.query.get_or_404(id)
        Product.query.filter_by(stock_group_id=id).update(
            {"stock_group_id": None}, synchronize_session=False
        )
        db.session.delete(group)
        db.session.commit()
        return jsonify({"message": "Stock group deleted successfully"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


@stock_group_bp.route("/stock-groups/summary", methods=["GET"])
def get_stock_group_summary():
    """Return closing stock balance summary for a stock group and date range."""
    try:
        today = date.today()
        default_from = today.replace(day=1)

        from_date_str = request.args.get("from_date")
        to_date_str = request.args.get("to_date")
        stock_group_param = (request.args.get("stock_group_id") or "").strip()

        from_date = _parse_date(from_date_str, default_from)
        to_date = _parse_date(to_date_str, today)
        if from_date is None or to_date is None:
            return jsonify({"error": "Invalid date format. Use YYYY-MM-DD."}), 400
        if from_date > to_date:
            return jsonify({"error": "From Date cannot be after To Date."}), 400

        to_date_end = datetime(to_date.year, to_date.month, to_date.day, 23, 59, 59)

        selected_group = None
        query = Product.query.options(joinedload(Product.stock_group_obj)).outerjoin(
            StockGroup, Product.stock_group_id == StockGroup.id
        )

        if stock_group_param and stock_group_param.lower() != "all":
            if stock_group_param.lower() == "uncategorized":
                query = query.filter(Product.stock_group_id.is_(None))
                selected_group_name = "Uncategorized"
                selected_group_id = "uncategorized"
            else:
                try:
                    group_id = int(stock_group_param)
                except ValueError:
                    return jsonify({"error": "Invalid stock_group_id"}), 400
                selected_group = StockGroup.query.get_or_404(group_id)
                query = query.filter(Product.stock_group_id == group_id)
                selected_group_name = selected_group.name
                selected_group_id = selected_group.id
        else:
            selected_group_name = "All Stock Groups"
            selected_group_id = "all"

        query = query.filter(
            db.or_(Product.created_at.is_(None), Product.created_at <= to_date_end)
        ).order_by(
            func.coalesce(StockGroup.name, "Uncategorized").asc(),
            Product.product_code.asc(),
            Product.name.asc(),
        )

        products = query.all()
        product_ids = [p.id for p in products]

        # Sum stock movements after to_date_end so historical closing balance = current_qty - post_delta
        post_deltas = {}
        if product_ids:
            rows = (
                db.session.query(
                    StockMovement.product_id,
                    func.coalesce(func.sum(StockMovement.change_qty), 0),
                )
                .filter(
                    StockMovement.product_id.in_(product_ids),
                    StockMovement.created_at > to_date_end,
                )
                .group_by(StockMovement.product_id)
                .all()
            )
            post_deltas = {pid: int(delta or 0) for pid, delta in rows}

        items = []
        total_quantity = 0
        total_value = 0.0
        valued_products = 0
        unvalued_products = 0

        for product in products:
            current_qty = int(product.quantity or 0)
            closing_qty = max(0, current_qty - post_deltas.get(product.id, 0))
            unit = product.unit or "NOS"
            code = (product.product_code or "").strip()
            particulars = f"{code} \u2013 {product.name}".strip() if code else product.name

            raw_rate = product.stock_rate
            rate_available = raw_rate is not None and float(raw_rate) > 0
            if rate_available:
                rate = round(float(raw_rate), 2)
                value = round(closing_qty * rate, 2)
                total_value += value
                valued_products += 1
            else:
                rate = None
                value = None
                unvalued_products += 1

            items.append({
                "productId": product.id,
                "productCode": code,
                "productName": product.name,
                "particulars": particulars,
                "stockGroupId": product.stock_group_id,
                "stockGroupName": product.stock_group_obj.name if product.stock_group_obj else "Uncategorized",
                "unit": unit,
                "quantity": closing_qty,
                "quantityDisplay": f"{closing_qty} {unit}",
                "rateAvailable": rate_available,
                "rate": rate,
                "value": value,
            })

            total_quantity += closing_qty

        company = (
            Company.query.filter_by(deleted_at=None, is_active=True)
            .order_by(Company.id.asc())
            .first()
        )
        if company is None:
            company = (
                Company.query.filter_by(deleted_at=None)
                .order_by(Company.id.asc())
                .first()
            )

        company_info = {
            "id": company.id if company else None,
            "name": (company.name if company and company.name else DEFAULT_COMPANY["name"]),
            "address": (company.address if company and company.address else DEFAULT_COMPANY["address"]),
            "email": (company.email if company and company.email else DEFAULT_COMPANY["email"]),
            "phone": (company.phone if company and company.phone else DEFAULT_COMPANY["phone"]),
        }

        return jsonify({
            "company": company_info,
            "report": {
                "reportName": "Stock Group Summary",
                "reportType": "Closing Balance",
                "stockGroupId": selected_group_id,
                "stockGroupName": selected_group_name,
                "fromDate": from_date.isoformat(),
                "toDate": to_date.isoformat(),
            },
            "items": items,
            "totals": {
                "totalProducts": len(items),
                "totalQuantity": total_quantity,
                "totalValue": round(total_value, 2),
                "valuedProducts": valued_products,
                "unvaluedProducts": unvalued_products,
            },
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
