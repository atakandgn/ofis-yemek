import type { Response } from "express";

interface SseClient {
  id: number;
  res: Response;
  userId: number;
  username: string;
}

let clients: SseClient[] = [];
let nextClientId = 1;

export function createClientId(): number {
  return nextClientId++;
}

export function addClient(client: SseClient): void {
  clients.push(client);
  console.log(
    `🔗 Kullanıcı bağlandı: \x1b[32m\x1b[1m${client.username}\x1b[0m` +
      ` (ID: \x1b[36m${client.id}\x1b[0m). Toplam: \x1b[36m\x1b[1m${clients.length}\x1b[0m`,
  );
}

export function removeClient(clientId: number, username: string): void {
  clients = clients.filter((c) => c.id !== clientId);
  console.log(
    `❌ Kullanıcı ayrıldı \x1b[32m\x1b[1m${username}\x1b[0m` +
      ` (ID: \x1b[31m${clientId}\x1b[0m). Kalan: \x1b[31m\x1b[1m${clients.length}\x1b[0m`,
  );
}

export function publish(type: string, data: Record<string, unknown>): void {
  const message = JSON.stringify({ type, ...data });
  clients.forEach((client) => {
    client.res.write(`data: ${message}\n\n`);
  });
  if (clients.length > 0) {
    console.log(
      `📢 \x1b[36m${clients.length}\x1b[0m istemciye '\x1b[33m${type}\x1b[0m' bildirimi gönderildi`,
    );
  }
}

export function publishToUser(
  userId: number,
  type: string,
  data: Record<string, unknown>,
): void {
  const message = JSON.stringify({ type, ...data });
  const targetClients = clients.filter((client) => client.userId === userId);
  targetClients.forEach((client) => {
    client.res.write(`data: ${message}\n\n`);
  });
  if (targetClients.length > 0) {
    console.log(
      `🔔 ${targetClients.length} istemciye kullanıcı bildirimi gönderildi`,
    );
  }
}

export function getClientCount(): number {
  return clients.length;
}
