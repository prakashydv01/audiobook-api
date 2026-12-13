// Copy into your Expo app. Requires: npx expo install expo-secure-store
import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL!; // e.g. http://192.168.1.5:3000

export type Book = {
  id: string; title: string; author: string; description: string; category: string;
  durationSec: number; sizeBytes: number; coverKey: string; coverUrl: string;
};
export type Player = {
  book: Book; audioUrl: string; audioUrlExpiresAt: string;
  positionSec: number; completed: boolean; isFavorite: boolean;
};
type User = { id: string; name: string; email: string; role: "user" | "admin" };
type Session = { token: string; user: User };

async function request<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const token = await SecureStore.getItemAsync("token");
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error ?? "Request failed");
  return result as T;
}

async function startSession(path: string, data: object) {
  const session = await request<Session>(path, "POST", data);
  await SecureStore.setItemAsync("token", session.token);
  return session.user;
}

export const api = {
  register: (name: string, email: string, password: string) =>
    startSession("/auth/register", { name, email, password }),
  login: (email: string, password: string) => startSession("/auth/login", { email, password }),
  logout: () => SecureStore.deleteItemAsync("token"),
  me: () => request<{ user: User }>("/me"),
  books: (page = 1, q = "") =>
    request<{ books: Book[]; nextPage: number | null }>(`/books?page=${page}&q=${encodeURIComponent(q)}`),
  player: (id: string) => request<Player>(`/books/${id}`),
  continueListening: () =>
    request<{ items: { book: Book; positionSec: number; updatedAt: string }[] }>("/progress"),
  saveProgress: (id: string, positionSec: number, completed = false, updatedAt = Date.now()) =>
    request(`/progress/${id}`, "PUT", { positionSec, completed, updatedAt }),
  favorites: () => request<{ books: Book[] }>("/favorites"),
  setFavorite: (id: string, on: boolean) => request(`/favorites/${id}`, on ? "PUT" : "DELETE"),
};
