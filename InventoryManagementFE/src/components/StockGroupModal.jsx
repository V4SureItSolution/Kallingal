import React, { useState, useEffect } from "react";
import { X, Plus, Edit, Trash2, Layers, Check } from "lucide-react";
import { API_BASE_URL } from "../utils/api";

const STOCK_GROUP_API = `${API_BASE_URL}/stock-groups`;

export default function StockGroupModal({
  isOpen,
  onClose,
  stockGroups,
  onGroupsChanged,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setName("");
      setDescription("");
      setEditingId(null);
      setError("");
      setSuccess("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Stock group name is required");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(STOCK_GROUP_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, description: description.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create stock group");
      }
      setName("");
      setDescription("");
      setSuccess(`Stock group "${data.name}" created`);
      await onGroupsChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (group) => {
    setEditingId(group.id);
    setEditName(group.name || "");
    setEditDescription(group.description || "");
    setError("");
    setSuccess("");
  };

  const handleUpdate = async (id) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setError("Stock group name is required");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${STOCK_GROUP_API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          description: editDescription.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update stock group");
      }
      setEditingId(null);
      setSuccess(`Updated stock group "${data.name}"`);
      await onGroupsChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (group) => {
    const msg =
      group.productCount > 0
        ? `Delete "${group.name}"? ${group.productCount} linked product(s) will remain in inventory as Uncategorized.`
        : `Delete stock group "${group.name}"?`;
    if (!window.confirm(msg)) return;

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${STOCK_GROUP_API}/${group.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete stock group");
      }
      setSuccess(`Deleted "${group.name}"`);
      await onGroupsChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const styles = {
    overlay: {
      position: "fixed",
      inset: 0,
      backgroundColor: "rgba(0, 0, 0, 0.72)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 1100,
      padding: "16px",
    },
    modal: {
      backgroundColor: "#1f2937",
      border: "1px solid #374151",
      borderRadius: "10px",
      width: "100%",
      maxWidth: "680px",
      maxHeight: "85vh",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      color: "#f9fafb",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "18px 24px",
      borderBottom: "1px solid #374151",
    },
    title: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      margin: 0,
      fontSize: "18px",
      fontWeight: "600",
    },
    closeBtn: {
      background: "none",
      border: "none",
      color: "#9ca3af",
      cursor: "pointer",
      padding: "4px",
    },
    body: {
      padding: "20px 24px",
      overflowY: "auto",
    },
    formRow: {
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto",
      gap: "12px",
      marginBottom: "16px",
      alignItems: "end",
    },
    label: {
      display: "block",
      fontSize: "12px",
      color: "#9ca3af",
      marginBottom: "5px",
      fontWeight: "500",
    },
    input: {
      width: "100%",
      height: "39px",
      boxSizing: "border-box",
      padding: "9px 11px",
      backgroundColor: "#111827",
      border: "1px solid #374151",
      borderRadius: "6px",
      color: "#f9fafb",
      fontSize: "14px",
    },
    addBtn: {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "9px 14px",
      backgroundColor: "#6366f1",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer",
      fontSize: "14px",
      fontWeight: "500",
      height: "39px",
    },
    alertError: {
      padding: "10px 12px",
      backgroundColor: "rgba(220, 38, 38, 0.2)",
      border: "1px solid #dc2626",
      color: "#f87171",
      borderRadius: "6px",
      marginBottom: "12px",
      fontSize: "13px",
    },
    alertSuccess: {
      padding: "10px 12px",
      backgroundColor: "rgba(22, 163, 74, 0.2)",
      border: "1px solid #16a34a",
      color: "#4ade80",
      borderRadius: "6px",
      marginBottom: "12px",
      fontSize: "13px",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      marginTop: "8px",
    },
    th: {
      textAlign: "left",
      padding: "10px 12px",
      backgroundColor: "#374151",
      color: "#f3f4f6",
      fontSize: "12px",
      fontWeight: "600",
    },
    td: {
      padding: "10px 12px",
      borderBottom: "1px solid #374151",
      fontSize: "13px",
      color: "#e5e7eb",
    },
    iconBtn: {
      background: "none",
      border: "none",
      cursor: "pointer",
      padding: "5px",
      borderRadius: "4px",
    },
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h2 style={styles.title}>
            <Layers size={20} color="#818cf8" />
            Manage Stock Groups
          </h2>
          <button style={styles.closeBtn} onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>

        <div style={styles.body}>
          {error && <div style={styles.alertError}>{error}</div>}
          {success && <div style={styles.alertSuccess}>{success}</div>}

          <form onSubmit={handleCreate} style={styles.formRow}>
            <div>
              <label style={styles.label}>Group Name *</label>
              <input
                style={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. DINING TABLE, TV STAND"
              />
            </div>
            <div>
              <label style={styles.label}>Description</label>
              <input
                style={styles.input}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>
            <button type="submit" style={styles.addBtn} disabled={saving}>
              <Plus size={16} /> Add Group
            </button>
          </form>

          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Stock Group Name</th>
                <th style={styles.th}>Description</th>
                <th style={styles.th}>Products</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {stockGroups.length === 0 ? (
                <tr>
                  <td
                    colSpan="4"
                    style={{
                      ...styles.td,
                      textAlign: "center",
                      color: "#9ca3af",
                      padding: "24px",
                    }}
                  >
                    No stock groups yet. Add groups like DINING TABLE, TV STAND, BED, CHAIR, or SOFA above.
                  </td>
                </tr>
              ) : (
                stockGroups.map((group) => (
                  <tr key={group.id}>
                    <td style={styles.td}>
                      {editingId === group.id ? (
                        <input
                          style={styles.input}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      ) : (
                        <strong>{group.name}</strong>
                      )}
                    </td>
                    <td style={styles.td}>
                      {editingId === group.id ? (
                        <input
                          style={styles.input}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                        />
                      ) : (
                        group.description || "-"
                      )}
                    </td>
                    <td style={styles.td}>{group.productCount || 0}</td>
                    <td style={styles.td}>
                      <div style={{ display: "flex", gap: "6px" }}>
                        {editingId === group.id ? (
                          <>
                            <button
                              type="button"
                              style={{ ...styles.iconBtn, color: "#4ade80" }}
                              onClick={() => handleUpdate(group.id)}
                              disabled={saving}
                              title="Save"
                            >
                              <Check size={16} />
                            </button>
                            <button
                              type="button"
                              style={{ ...styles.iconBtn, color: "#9ca3af" }}
                              onClick={() => setEditingId(null)}
                              title="Cancel"
                            >
                              <X size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              style={{ ...styles.iconBtn, color: "#818cf8" }}
                              onClick={() => startEdit(group)}
                              title="Edit"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              type="button"
                              style={{ ...styles.iconBtn, color: "#ef4444" }}
                              onClick={() => handleDelete(group)}
                              disabled={saving}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
