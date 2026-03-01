import { db } from "../db/index.js";

export interface MenuRow {
  id: number;
  name: string;
  price: number;
  active: number;
}

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  active: boolean;
}

function formatMenuItem(m: MenuRow): MenuItem {
  return { id: m.id, name: m.name, price: m.price, active: m.active === 1 };
}

export const menuRepo = {
  getAll(activeOnly = true): MenuItem[] {
    const query = activeOnly
      ? "SELECT * FROM menu WHERE active = 1"
      : "SELECT * FROM menu";
    return (db.prepare(query).all() as MenuRow[]).map(formatMenuItem);
  },

  findById(id: number): MenuRow | undefined {
    return db.prepare("SELECT * FROM menu WHERE id = ?").get(id) as
      | MenuRow
      | undefined;
  },

  create(name: string, price: number): number {
    const result = db
      .prepare("INSERT INTO menu (name, price, active) VALUES (?, ?, 1)")
      .run(name, price);
    return result.lastInsertRowid as number;
  },

  update(id: number, name: string, price: number, active: number): void {
    db.prepare(
      "UPDATE menu SET name = ?, price = ?, active = ? WHERE id = ?",
    ).run(name, price, active, id);
  },

  delete(id: number): void {
    db.prepare("DELETE FROM menu WHERE id = ?").run(id);
  },
};
