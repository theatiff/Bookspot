// Backend: runs on Cloudflare as a Pages Function (a Worker). PDFs and books.json live in R2.
interface Env { BUCKET: any; OWNER_PASSWORD: string; }

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  // Every request needs the owner password, so all books stay private
  if (!env.OWNER_PASSWORD || request.headers.get("Authorization") !== "Bearer " + env.OWNER_PASSWORD)
    return new Response("Please log in.", { status: 401 });
  const url = new URL(request.url);
  const [, , route, id] = url.pathname.split("/");
  const method = request.method;
  const read = async () => { const o = await env.BUCKET.get("books.json"); return { books: o ? await o.json() as any[] : [], etag: o?.etag }; };
  // Retry if another save happened at the same moment
  const update = async (change: (books: any[]) => any[]) => {
    for (let i = 0; i < 4; i++) {
      const { books, etag } = await read();
      const ok = await env.BUCKET.put("books.json", JSON.stringify(change(books)), etag ? { onlyIf: { etagMatches: etag } } : {});
      if (ok) return new Response("ok");
    }
    return new Response("Could not save.", { status: 409 });
  };

  if (route === "books" && method === "GET") return Response.json((await read()).books);

  if (route === "upload" && method === "PUT") {
    const q = url.searchParams, hash = q.get("hash") ?? "";
    if (!/^[a-f0-9]{64}$/.test(hash) || !request.body) return new Response("Bad upload.", { status: 400 });
    if ((await read()).books.some(b => b.id === hash)) return new Response("This book is already in your library.", { status: 409 });
    const key = `pdf/${hash}.pdf`;
    // R2 rejects the file if its contents do not match the hash
    const saved = await env.BUCKET.put(key, request.body, { sha256: hash });
    const start = await env.BUCKET.get(key, { range: { offset: 0, length: 5 } });
    if ((await start.text()) !== "%PDF-") { await env.BUCKET.delete(key); return new Response("That file is not a PDF.", { status: 400 }); }
    const text = (n: string) => (q.get(n) ?? "").slice(0, 600);
    return update(books => [...books, { id: hash, title: text("title") || "Untitled", author: text("author"), category: text("category") || "Other",
      year: text("year"), description: text("description"), size: saved.size, added: Date.now() }]);
  }

  if (!/^[a-f0-9]{64}$/.test(id ?? "")) return new Response("Not found.", { status: 404 });

  if (route === "file" && method === "GET") {
    const file = await env.BUCKET.get(`pdf/${id}.pdf`);
    return file ? new Response(file.body, { headers: { "Content-Type": "application/pdf", "Content-Length": String(file.size), "Cache-Control": "private, no-store" } })
      : new Response("Not found.", { status: 404 });
  }
  if (route === "books" && method === "PATCH") {
    const body: any = await request.json();
    const allowed = ["favourite", "status", "page", "pages", "opened", "cover"];
    const change = Object.fromEntries(Object.entries(body).filter(([k]) => allowed.includes(k)));
    return update(books => books.map(b => b.id === id ? { ...b, ...change } : b));
  }
  if (route === "books" && method === "DELETE") {
    await env.BUCKET.delete(`pdf/${id}.pdf`);
    return update(books => books.filter(b => b.id !== id));
  }
  return new Response("Not found.", { status: 404 });
}
