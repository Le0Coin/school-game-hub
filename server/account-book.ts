import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ACCOUNT_BOOK_DIR = path.join(root, "passwords-usernames");
const jsonPath = path.join(ACCOUNT_BOOK_DIR, "accounts.json");
const txtPath = path.join(ACCOUNT_BOOK_DIR, "accounts.txt");

type Book = Record<string, string>;

function hosted() {
  return Boolean(
    process.env.CURSOR_APP_ID ||
      process.env.FLY_APP_NAME ||
      process.env.RENDER ||
      process.env.RAILWAY_ENVIRONMENT ||
      process.env.RAILWAY_SERVICE_ID,
  );
}

function readBook(): Book {
  try {
    if (!fs.existsSync(jsonPath)) return {};
    return JSON.parse(fs.readFileSync(jsonPath, "utf8")) as Book;
  } catch {
    return {};
  }
}

function writeBook(book: Book) {
  fs.mkdirSync(ACCOUNT_BOOK_DIR, { recursive: true });
  const ordered = Object.keys(book)
    .sort((a, b) => a.localeCompare(b))
    .reduce<Book>((acc, k) => {
      acc[k] = book[k];
      return acc;
    }, {});
  fs.writeFileSync(jsonPath, JSON.stringify(ordered, null, 2) + "\n", "utf8");
  const lines = [
    "HOST ONLY — passwords in plain text so you can remind people at school.",
    "Do not share this folder. Keep it on the host laptop.",
    "",
    "username | password",
    "-------------------",
    ...Object.entries(ordered).map(([u, p]) => `${u} | ${p}`),
    "",
  ];
  fs.writeFileSync(txtPath, lines.join("\n"), "utf8");
}

/** Save/update plaintext username+password for the laptop host recovery folder. */
export function rememberPlainAccount(username: string, password: string) {
  if (hosted()) return;
  const user = username.trim();
  if (!user || !password) return;
  const book = readBook();
  book[user] = password;
  writeBook(book);
}

export function ensureAccountBookFolder() {
  if (hosted()) return;
  fs.mkdirSync(ACCOUNT_BOOK_DIR, { recursive: true });
  if (!fs.existsSync(txtPath)) {
    writeBook(readBook());
  }
  const readme = path.join(ACCOUNT_BOOK_DIR, "README.txt");
  if (!fs.existsSync(readme)) {
    fs.writeFileSync(
      readme,
      "Open accounts.txt to see username | password for every account created on this laptop.\n",
      "utf8",
    );
  }
}
