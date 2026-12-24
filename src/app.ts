// @ts-ignore: PDF.js is loaded from a CDN
import * as pdfjs from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

interface Book { id: string; title: string; author: string; category: string; year: string; description: string;
  size: number; added: number; favourite?: boolean; status?: string; page?: number; pages?: number; opened?: number; cover?: string; }

const $ = <T extends HTMLElement = any>(id: string) => document.getElementById(id) as unknown as T;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mb = (n: number) => (n / 1048576).toFixed(1) + " MB";
const auth = () => ({ Authorization: "Bearer " + (localStorage.getItem("key") ?? "") });
let books: Book[] = [];

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch("/api/" + path, { ...init, headers: auth() });
  if (res.status === 401) { if (!$("login").open) $("login").showModal(); throw new Error("Wrong password"); }
  if (!res.ok) throw new Error(await res.text());
  return res;
}
async function load() { books = await (await api("books")).json(); $("login").close(); render(); }

const pct = (b: Book) => b.pages ? Math.round((b.page ?? 1) / b.pages * 100) : 0;

function render() {
  const q = $("search").value.toLowerCase(), cat = $("category").value, sort = $("sort").value;
  const base = ["Fiction", "Science", "Technology", "Programming", "Artificial Intelligence", "Mathematics", "Poetry", "Personal Development", "Other"];
  const cats = [...new Set([...base, ...books.map(b => b.category)])];
  $("category").innerHTML = `<option value="">All categories</option>` + cats.map(c => `<option>${esc(c)}</option>`).join("");
  $("category").value = cat;
  $("cats").innerHTML = cats.map(c => `<option value="${esc(c)}">`).join("");
  const list = books.filter(b => (b.title + " " + b.author).toLowerCase().includes(q) && (!cat || b.category === cat) && (!$("favOnly").checked || b.favourite))
    .sort((a, b) => sort === "added" ? b.added - a.added : sort === "opened" ? (b.opened ?? 0) - (a.opened ?? 0)
      : sort === "title" ? a.title.localeCompare(b.title) : a.author.localeCompare(b.author));
  $("stats").textContent = `${books.length} books, ${books.filter(b => b.status === "reading").length} being read, ${books.filter(b => b.status === "completed").length} completed`;
  const last = books.filter(b => b.status === "reading").sort((a, b) => (b.opened ?? 0) - (a.opened ?? 0))[0];
  $("resume").hidden = !last;
  if (last) { $("resume").textContent = `Continue reading ${last.title}, page ${last.page} (${pct(last)}%)`; $("resume").onclick = () => openReader(last); }
  $("shelf").innerHTML = list.map(b => {
    const hue = [...b.title].reduce((h, c) => h + c.charCodeAt(0) * 7, 0) % 360;
    return `<button class="book" data-id="${b.id}"><span class="cover" style="--h:${hue}${b.cover?.startsWith("data:image/jpeg;base64,") ? `;background:url(${b.cover}) center/cover` : ""}"><b>${esc(b.title)}</b><small>${b.favourite ? "★ " : ""}${esc(b.author)}</small></span><span class="name">${esc(b.title)}<small>${esc(b.author)}</small></span>${b.pages ? `<span class="meter" title="${pct(b)}% read"><i style="width:${pct(b)}%"></i></span>` : ""}</button>`;
  }).join("") || "<p>No books here yet. Add a book or change your search.</p>";
}

async function save(book: Book, change: Partial<Book>) {
  Object.assign(book, change);
  await api("books/" + book.id, { method: "PATCH", body: JSON.stringify(change) });
}

function showDetail(b: Book) {
  const d = $("detail");
  d.innerHTML = `<h2>${esc(b.title)}</h2><p>${esc(b.author)} ${esc(b.year)}<br>${esc(b.category)}, ${mb(b.size)}</p><p>${esc(b.description)}</p>
    <p>${b.pages ? `Page ${b.page} of ${b.pages}` : "Not opened yet"}</p>
    <select id="status"><option value="unread">Unread</option><option value="reading">Currently reading</option><option value="completed">Completed</option></select>
    <nav><button class="main" id="read">Read</button><button id="fav">${b.favourite ? "Remove favourite" : "Add favourite"}</button>
    <button id="download">Download</button><button id="del">Delete</button><button data-close>Close</button></nav>`;
  $("status").value = b.status ?? "unread";
  $("status").onchange = async () => { await save(b, { status: $("status").value }); render(); };
  $("fav").onclick = async () => { await save(b, { favourite: !b.favourite }); render(); showDetail(b); };
  $("read").onclick = () => { d.close(); openReader(b); };
  $("download").onclick = async () => {
    const url = URL.createObjectURL(await (await api("file/" + b.id)).blob());
    Object.assign(document.createElement("a"), { href: url, download: b.title + ".pdf" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  $("del").onclick = async () => {
    if (!confirm(`Delete "${b.title}" for good?`)) return;
    await api("books/" + b.id, { method: "DELETE" }); d.close(); await load();
  };
  if (!d.open) d.showModal();
}

// ---------- Reader ----------
let pdf: any, current: Book, page = 1, zoom = 1, task: any, timer = 0, request = 0;

async function openReader(b: Book) {
  const mine = ++request;
  current = b; page = b.page ?? 1; zoom = 1; pdf = null;
  $("canvas").width = 0; $("readerMsg").textContent = "Opening book…"; $("reader").showModal();
  try {
    const doc = await pdfjs.getDocument({ url: "/api/file/" + b.id, httpHeaders: auth() }).promise;
    if (mine !== request) return;
    pdf = doc; $("total").textContent = String(pdf.numPages); $("slider").max = String(pdf.numPages); $("readerMsg").textContent = "";
    await draw();
  } catch { $("readerMsg").textContent = "Could not open this PDF. Close it and try again."; }
}

async function draw() {
  if (!pdf) return;
  const p = await pdf.getPage(page), canvas: HTMLCanvasElement = $("canvas");
  const fit = Math.min(($("stage").clientWidth - 24) / p.getViewport({ scale: 1 }).width, 1.6);
  const view = p.getViewport({ scale: fit * zoom }), ratio = devicePixelRatio || 1;
  task?.cancel();
  canvas.width = view.width * ratio; canvas.height = view.height * ratio;
  canvas.style.width = view.width + "px";
  task = p.render({ canvasContext: canvas.getContext("2d")!, viewport: view, transform: [ratio, 0, 0, ratio, 0, 0] });
  await task.promise.catch(() => {});
  $("pageNo").value = String(page); $("slider").value = String(page);
}

function go(n: number) {
  if (!pdf) return;
  page = Math.max(1, Math.min(pdf.numPages, n || 1));
  const c = $("canvas"); c.classList.remove("turn"); void c.offsetWidth; c.classList.add("turn");
  draw(); clearTimeout(timer); timer = window.setTimeout(remember, 1000);
}
const remember = () => pdf && save(current, { page, pages: pdf.numPages, opened: Date.now(),
  status: current.status === "completed" || page === pdf.numPages ? "completed" : "reading" }).then(render);

$("prev").onclick = () => go(page - 1);
$("next").onclick = () => go(page + 1);
$("pageNo").onchange = () => go(Number($("pageNo").value));
$("zoomIn").onclick = () => { zoom = Math.min(3, zoom + .2); draw(); };
$("zoomOut").onclick = () => { zoom = Math.max(.4, zoom - .2); draw(); };
$("full").onclick = () => document.fullscreenElement ? document.exitFullscreen() : $("reader").requestFullscreen?.();
$("closeReader").onclick = () => $("reader").close();
$("reader").onclose = () => { request++; clearTimeout(timer); remember(); };
addEventListener("keydown", e => { if ($("reader").open && e.key === "ArrowRight") go(page + 1); if ($("reader").open && e.key === "ArrowLeft") go(page - 1); });

$("slider").onchange = () => go(Number($("slider").value));
$("night").onclick = () => $("night").setAttribute("aria-pressed", String($("reader").classList.toggle("night")));
let touchX = 0;
$("stage").ontouchstart = (e: TouchEvent) => { touchX = e.touches.length === 1 ? e.touches[0].clientX : 0; };
$("stage").ontouchend = (e: TouchEvent) => {
  const dx = e.changedTouches[0].clientX - touchX;
  if (touchX && zoom <= 1 && Math.abs(dx) > 60) go(page + (dx < 0 ? 1 : -1));
};

const setView = (list: boolean) => { $("shelf").classList.toggle("list", list); $("viewBtn").textContent = list ? "Grid view" : "List view"; };
setView(localStorage.getItem("view") === "list");
$("viewBtn").onclick = () => { const list = !$("shelf").classList.contains("list"); setView(list); localStorage.setItem("view", list ? "list" : ""); };
addEventListener("keydown", e => {
  if (e.key === "/" && !document.querySelector("dialog[open]") && document.activeElement !== $("search")) { e.preventDefault(); $("search").focus(); }
});

// Use the first page of the PDF as the book cover
async function addCover(file: File, id: string) {
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const p = await doc.getPage(1), view = p.getViewport({ scale: 240 / p.getViewport({ scale: 1 }).width });
  const canvas = Object.assign(document.createElement("canvas"), { width: view.width, height: view.height });
  await p.render({ canvasContext: canvas.getContext("2d")!, viewport: view }).promise;
  await api("books/" + id, { method: "PATCH", body: JSON.stringify({ cover: canvas.toDataURL("image/jpeg", 0.7) }) });
}

// ---------- Upload ----------
const form: HTMLFormElement = $("uploadForm");
const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
field("file").onchange = () => {
  const f = field("file").files?.[0]; if (!f) return;
  $("size").textContent = mb(f.size);
  field("title").value ||= f.name.replace(/\.pdf$/i, "");
};
form.onsubmit = async e => {
  e.preventDefault();
  const file = field("file").files![0], msg = $("uploadMsg"), button = form.querySelector<HTMLButtonElement>(".main")!;
  if (!file.name.toLowerCase().endsWith(".pdf") || file.size > 95 * 1048576) { msg.textContent = "Choose a PDF under 95 MB."; return; }
  button.disabled = true; msg.textContent = "Checking file…";
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const hash = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
  const meta = new URLSearchParams({ hash });
  for (const n of ["title", "author", "category", "year", "description"]) meta.set(n, field(n).value);
  const xhr = new XMLHttpRequest();
  xhr.open("PUT", "/api/upload?" + meta);
  xhr.setRequestHeader("Authorization", auth().Authorization);
  xhr.upload.onprogress = ev => { $("bar").value = ev.loaded / ev.total * 100; msg.textContent = "Uploading…"; };
  xhr.onload = async () => {
    button.disabled = false;
    if (xhr.status !== 200) { msg.textContent = xhr.responseText + " Press Upload book to retry."; return; }
    await addCover(file, hash).catch(() => {}); form.reset(); $("bar").value = 0; msg.textContent = "Book uploaded."; await load();
  };
  xhr.onerror = () => { button.disabled = false; msg.textContent = "Connection lost. Press Upload book to retry."; };
  xhr.send(file);
};

// ---------- Page events ----------
$("shelf").onclick = (e: Event) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>(".book"); if (!el) return;
  el.classList.add("opening");
  setTimeout(() => { el.classList.remove("opening"); showDetail(books.find(b => b.id === el.dataset.id)!); }, 420);
};
for (const id of ["search", "category", "sort", "favOnly"]) $(id).oninput = render;
document.addEventListener("click", e => (e.target as HTMLElement).closest("[data-close]")?.closest("dialog")?.close());
$("addBtn").onclick = () => $("upload").showModal();
$("outBtn").onclick = () => { localStorage.removeItem("key"); location.reload(); };
$("themeBtn").onclick = () => localStorage.setItem("dark", document.documentElement.classList.toggle("dark") ? "1" : "");
if (localStorage.getItem("dark") ?? matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.classList.add("dark");
$("loginForm").onsubmit = (e: Event) => {
  e.preventDefault(); localStorage.setItem("key", $("password").value);
  load().catch(err => $("loginMsg").textContent = err.message);
};
load().catch(() => {});
