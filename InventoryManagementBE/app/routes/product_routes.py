from flask import Blueprint, request, jsonify
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import joinedload

from app import db
from app.models.product import Product
from app.models.stock_group import StockGroup
from app.models.stock_movement import record_stock_movement

product_bp = Blueprint("product_bp", __name__)


def _parse_float_field(data, key, label, default=0.0):
    """Parse a non-negative float field from payload, returning (value, error_msg)."""
    raw = data.get(key, default)
    if raw is None or raw == "":
        return float(default), None
    try:
        val = float(raw)
    except (TypeError, ValueError):
        return None, f"Invalid {label}"
    if val < 0:
        return None, f"{label.capitalize()} cannot be negative"
    return val, None


def _resolve_stock_group_id(data):
    """Resolve stock_group_id from stockGroupId or stockGroupName (creating group if needed)."""
    raw_id = data.get("stockGroupId")
    if raw_id not in (None, "", "null"):
        try:
            group_id = int(raw_id)
        except (TypeError, ValueError):
            return None, "Invalid stock group"
        group = StockGroup.query.get(group_id)
        if not group:
            return None, "Selected stock group does not exist"
        return group.id, None

    group_name = (data.get("stockGroupName") or "").strip()
    if group_name:
        group = StockGroup.query.filter(
            func.lower(StockGroup.name) == group_name.lower()
        ).first()
        if not group:
            group = StockGroup(name=group_name)
            db.session.add(group)
            db.session.flush()
        return group.id, None

    return None, None


def validate_product_data(data, product_id=None, partial=False):
    """Validate product creation or update payload."""
    errors = []

    if not partial or "name" in data:
        if not (data.get("name") or "").strip():
            errors.append("Product name is required")

    if not partial or "productCode" in data:
        code = (str(data.get("productCode") or "")).strip()
        if code:
            dup_query = Product.query.filter(
                func.lower(Product.product_code) == code.lower()
            )
            if product_id is not None:
                dup_query = dup_query.filter(Product.id != product_id)
            if dup_query.first():
                errors.append(f"Product code '{code}' already exists")

    if not partial or "buyPrice" in data:
        _, err = _parse_float_field(data, "buyPrice", "buy price", 0.0)
        if err:
            errors.append(err)

    if not partial or "sellPrice" in data:
        _, err = _parse_float_field(data, "sellPrice", "sell price", 0.0)
        if err:
            errors.append(err)

    if not partial or "stockRate" in data:
        _, err = _parse_float_field(data, "stockRate", "stock rate", 0.0)
        if err:
            errors.append(err)

    if not partial or "quantity" in data:
        raw_qty = data.get("quantity", 0)
        if raw_qty not in (None, ""):
            try:
                qty = int(raw_qty)
                if qty < 0:
                    errors.append("Quantity cannot be negative")
            except (TypeError, ValueError):
                errors.append("Invalid quantity")

    return errors


def _parse_watts(raw_watts):
    if raw_watts in (None, ""):
        return None
    try:
        return float(raw_watts)
    except (TypeError, ValueError):
        import re
        text = str(raw_watts).strip().lower()
        match = re.search(r"(\d+(?:\.\d+)?)", text)
        if not match:
            return None
        num = float(match.group(1))
        if "year" in text:
            return num * 12.0
        return num


# ------------------ CREATE PRODUCT ------------------
@product_bp.route("/products", methods=["POST"])
def create_product():
    try:
        data = request.get_json() or {}

        errors = validate_product_data(data)
        if errors:
            return jsonify({"errors": errors}), 400

        stock_group_id, group_err = _resolve_stock_group_id(data)
        if group_err:
            return jsonify({"errors": [group_err]}), 400

        product_code = (str(data.get("productCode") or "")).strip() or None
        unit = (str(data.get("unit") or "NOS")).strip().upper() or "NOS"
        buy_price = float(data.get("buyPrice") or 0)
        sell_price = float(data.get("sellPrice") or 0)
        stock_rate = float(data.get("stockRate") or 0)
        quantity = int(data.get("quantity") or 0)

        product = Product(
            product_code=product_code,
            name=data.get("name", "").strip(),
            model=(data.get("model") or "").strip(),
            type=(data.get("type") or "").strip(),
            watts=_parse_watts(data.get("watts")),
            stock_group_id=stock_group_id,
            unit=unit,
            buy_price=buy_price,
            sell_price=sell_price,
            stock_rate=stock_rate,
            quantity=quantity,
        )

        product.calculate_values()

        db.session.add(product)
        db.session.flush()
        record_stock_movement(
            product,
            change_qty=quantity,
            movement_type="opening",
            reference="Product Created",
        )
        db.session.commit()

        return jsonify(product.to_dict()), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


# ------------------ GET ALL PRODUCTS ------------------
@product_bp.route("/products", methods=["GET"])
def get_products():
    try:
        page = request.args.get("page", 1, type=int)
        per_page = request.args.get("per_page", 10, type=int)

        product_type = request.args.get("type")
        min_price = request.args.get("min_price", type=float)
        max_price = request.args.get("max_price", type=float)
        search = (request.args.get("search") or "").strip()
        stock_group_id = (request.args.get("stock_group_id") or "").strip()
        sort_by = (request.args.get("sort_by") or "id").strip()
        sort_dir = (request.args.get("sort_dir") or "desc").strip().lower()

        query = Product.query.options(joinedload(Product.stock_group_obj)).outerjoin(
            StockGroup, Product.stock_group_id == StockGroup.id
        )

        if product_type:
            query = query.filter(Product.type == product_type)
        if min_price is not None:
            query = query.filter(Product.sell_price >= min_price)
        if max_price is not None:
            query = query.filter(Product.sell_price <= max_price)

        if stock_group_id and stock_group_id.lower() != "all":
            if stock_group_id.lower() == "uncategorized":
                query = query.filter(Product.stock_group_id.is_(None))
            else:
                try:
                    query = query.filter(Product.stock_group_id == int(stock_group_id))
                except ValueError:
                    return jsonify({"error": "Invalid stock_group_id"}), 400

        if search:
            like_term = f"%{search}%"
            filters = [
                Product.product_code.ilike(like_term),
                Product.name.ilike(like_term),
                Product.model.ilike(like_term),
                Product.type.ilike(like_term),
                StockGroup.name.ilike(like_term),
            ]
            if search.isdigit():
                filters.append(Product.id == int(search))
            query = query.filter(or_(*filters))

        sort_map = {
            "id": Product.id,
            "product_code": Product.product_code,
            "productCode": Product.product_code,
            "name": Product.name,
            "quantity": Product.quantity,
            "stock_value": Product.stock_value,
            "stockValue": Product.stock_value,
            "stock_rate": Product.stock_rate,
            "stockRate": Product.stock_rate,
            "created_at": Product.created_at,
        }
        sort_col = sort_map.get(sort_by, Product.id)
        order_fn = asc if sort_dir == "asc" else desc
        query = query.order_by(order_fn(sort_col), Product.id.asc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)

        return jsonify({
            "items": [p.to_dict() for p in pagination.items],
            "total": pagination.total,
            "pages": pagination.pages,
            "current_page": page,
            "per_page": per_page,
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 400


# ------------------ GET SINGLE PRODUCT ------------------
@product_bp.route("/products/<int:id>", methods=["GET"])
def get_product(id):
    try:
        product = Product.query.options(joinedload(Product.stock_group_obj)).get_or_404(id)
        return jsonify(product.to_dict()), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400


# ------------------ UPDATE PRODUCT ------------------
@product_bp.route("/products/<int:id>", methods=["PUT"])
def update_product(id):
    try:
        product = Product.query.get_or_404(id)
        data = request.get_json() or {}

        errors = validate_product_data(data, product_id=id, partial=True)
        if errors:
            return jsonify({"errors": errors}), 400

        old_quantity = int(product.quantity or 0)

        if "productCode" in data:
            product.product_code = (str(data.get("productCode") or "")).strip() or None
        if "name" in data and data["name"] is not None:
            product.name = data["name"].strip()
        if "model" in data and data["model"] is not None:
            product.model = data["model"].strip()
        if "type" in data and data["type"] is not None:
            product.type = data["type"].strip()
        if "watts" in data:
            product.watts = _parse_watts(data.get("watts"))
        if "stockGroupId" in data or "stockGroupName" in data:
            stock_group_id, group_err = _resolve_stock_group_id(data)
            if group_err:
                return jsonify({"errors": [group_err]}), 400
            product.stock_group_id = stock_group_id
        if "unit" in data:
            product.unit = (str(data.get("unit") or "NOS")).strip().upper() or "NOS"
        if "buyPrice" in data and data["buyPrice"] not in (None, ""):
            product.buy_price = float(data["buyPrice"])
        if "sellPrice" in data and data["sellPrice"] not in (None, ""):
            product.sell_price = float(data["sellPrice"])
        if "stockRate" in data:
            product.stock_rate = float(data["stockRate"] or 0)
        if "quantity" in data and data["quantity"] not in (None, ""):
            product.quantity = int(data["quantity"])

        product.calculate_values()
        db.session.flush()

        qty_diff = int(product.quantity or 0) - old_quantity
        if qty_diff != 0:
            record_stock_movement(
                product,
                change_qty=qty_diff,
                movement_type="adjustment",
                reference="Product Updated",
            )

        db.session.commit()

        return jsonify(product.to_dict()), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


# ------------------ DELETE PRODUCT ------------------
@product_bp.route("/products/<int:id>", methods=["DELETE"])
def delete_product(id):
    try:
        product = Product.query.get_or_404(id)

        db.session.delete(product)
        db.session.commit()

        return jsonify({"message": "Product deleted successfully"}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


# ------------------ BULK CREATE PRODUCTS ------------------
@product_bp.route("/products/bulk", methods=["POST"])
def bulk_create_products():
    try:
        data = request.get_json() or {}
        products = data.get("products", [])

        if not products:
            return jsonify({"error": "No products provided"}), 400

        created_products = []
        errors = []
        seen_codes = set()

        for idx, product_data in enumerate(products):
            try:
                validation_errors = validate_product_data(product_data)
                code = (str(product_data.get("productCode") or "")).strip()
                if code:
                    if code.lower() in seen_codes:
                        validation_errors.append(f"Duplicate product code '{code}' in batch")
                    else:
                        seen_codes.add(code.lower())

                if validation_errors:
                    errors.append({
                        "index": idx,
                        "errors": validation_errors,
                        "data": product_data,
                    })
                    continue

                stock_group_id, group_err = _resolve_stock_group_id(product_data)
                if group_err:
                    errors.append({
                        "index": idx,
                        "errors": [group_err],
                        "data": product_data,
                    })
                    continue

                qty = int(product_data.get("quantity") or 0)
                product = Product(
                    product_code=code or None,
                    name=product_data.get("name", "").strip(),
                    model=(product_data.get("model") or "").strip(),
                    type=(product_data.get("type") or "").strip(),
                    watts=_parse_watts(product_data.get("watts")),
                    stock_group_id=stock_group_id,
                    unit=(str(product_data.get("unit") or "NOS")).strip().upper() or "NOS",
                    buy_price=float(product_data.get("buyPrice") or 0),
                    sell_price=float(product_data.get("sellPrice") or 0),
                    stock_rate=float(product_data.get("stockRate") or 0),
                    quantity=qty,
                )

                product.calculate_values()
                db.session.add(product)
                db.session.flush()
                record_stock_movement(
                    product,
                    change_qty=qty,
                    movement_type="opening",
                    reference="Bulk Product Import",
                )
                created_products.append(product)

            except Exception as e:
                errors.append({
                    "index": idx,
                    "error": str(e),
                    "data": product_data,
                })

        if created_products:
            db.session.commit()

        return jsonify({
            "created": [p.to_dict() for p in created_products],
            "errors": errors,
            "total_created": len(created_products),
            "total_errors": len(errors),
        }), 201 if created_products else 400

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


# ------------------ PRODUCT STATISTICS ------------------
@product_bp.route("/products/statistics", methods=["GET"])
def get_product_statistics():
    try:
        stats = db.session.query(
            func.count(Product.id).label("total_products"),
            func.sum(Product.quantity).label("total_quantity"),
            func.avg(Product.sell_price).label("avg_sell_price"),
            func.avg(Product.buy_price).label("avg_buy_price"),
            func.sum(Product.amount).label("total_value"),
            func.sum(Product.stock_value).label("total_stock_value"),
        ).first()

        type_counts = db.session.query(
            Product.type,
            func.count(Product.id).label("count"),
        ).group_by(Product.type).all()

        return jsonify({
            "total_products": stats.total_products or 0,
            "total_quantity": stats.total_quantity or 0,
            "average_sell_price": round(stats.avg_sell_price or 0, 2),
            "average_buy_price": round(stats.avg_buy_price or 0, 2),
            "total_inventory_value": round(stats.total_value or 0, 2),
            "total_stock_value": round(stats.total_stock_value or 0, 2),
            "products_by_type": [
                {"type": t[0] or "Uncategorized", "count": t[1]} for t in type_counts
            ],
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 400
