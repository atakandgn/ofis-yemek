import { db } from "../db/index.js";

export interface MenuRow {
  id: number;
  name: string;
  price: number;
  active: number;
  restaurant_id: number | null;
}

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  active: boolean;
  restaurantId: number | null;
}

function formatMenuItem(m: MenuRow): MenuItem {
  return {
    id: m.id,
    name: m.name,
    price: m.price,
    active: m.active === 1,
    restaurantId: m.restaurant_id ?? null,
  };
}

export const menuRepo = {
  getAll(activeOnly = true, restaurantId?: number): MenuItem[] {
    const conditions: string[] = [];
    if (activeOnly) conditions.push("active = 1");
    if (restaurantId !== undefined)
      conditions.push(`restaurant_id = ${restaurantId}`);
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    return (db.prepare(`SELECT * FROM menu ${where}`).all() as MenuRow[]).map(
      formatMenuItem,
    );
  },

  getByActiveRestaurant(): MenuItem[] {
    return (
      db
        .prepare(
          `SELECT m.* FROM menu m
           INNER JOIN restaurants r ON r.id = m.restaurant_id
           WHERE r.is_active = 1 AND m.active = 1`,
        )
        .all() as MenuRow[]
    ).map(formatMenuItem);
  },

  findById(id: number): MenuRow | undefined {
    return db.prepare("SELECT * FROM menu WHERE id = ?").get(id) as
      | MenuRow
      | undefined;
  },

  create(name: string, price: number, restaurantId?: number): number {
    if (restaurantId !== undefined) {
      const result = db
        .prepare(
          "INSERT INTO menu (name, price, active, restaurant_id) VALUES (?, ?, 1, ?)",
        )
        .run(name, price, restaurantId);
      return result.lastInsertRowid as number;
    }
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

  unassignFromRestaurant(restaurantId: number): void {
    db.prepare(
      "UPDATE menu SET restaurant_id = NULL WHERE restaurant_id = ?",
    ).run(restaurantId);
  },

  assignRestaurant(menuItemId: number, restaurantId: number | null): void {
    db.prepare("UPDATE menu SET restaurant_id = ? WHERE id = ?").run(
      restaurantId,
      menuItemId,
    );
  },
};
