import { Client, TablesDB, TablesDBIndexType } from "node-appwrite";
const {
  APPWRITE_ENDPOINT,
  APPWRITE_PROJECT,
  APPWRITE_DATABASE: databaseId = "worthscroll",
  APPWRITE_KEY,
} = process.env;
if (!APPWRITE_PROJECT || !APPWRITE_KEY || !APPWRITE_ENDPOINT)
  throw Error("Configure .env.local first");
const db = new TablesDB(
  new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT)
    .setKey(APPWRITE_KEY),
);
const base = {
  id: 96,
  description: "Text",
  status: 24,
  featured: "Boolean",
  added: "Datetime",
  refreshed: "Datetime",
};
const schema = {
  categories: [
    {
      name: 120,
      slug: 64,
      description: "Text",
      icon: 40,
      active: "Boolean",
      position: "Integer",
    },
    ["!slug", "active,position"],
  ],
  channels: [
    { ...base, name: 256, url: 512, banner: "Text", avatar: "Text" },
    ["!id", "status", "refreshed"],
  ],
  videos: [
    {
      ...base,
      title: 512,
      thumbnail: 512,
      channel: 96,
      category: 64,
      tags: "Array",
      seconds: "Integer",
      published: "Datetime",
      embeddable: "Boolean",
      available: "Boolean",
      reviewed: "Boolean",
    },
    [
      "!id",
      "status,available,embeddable",
      "channel",
      "category",
      "refreshed",
      "added",
    ],
  ],
  tags: [
    { name: 120, slug: 64, category: 64, active: "Boolean" },
    ["!slug", "category"],
  ],
  user_profiles: [
    {
      user: 48,
      theme: 16,
      display: 16,
      personal: "Boolean",
      interests: "Array",
      tags: "Array",
      likes: "Array",
      saved: "Array",
      follows: "Array",
      dismissed: "Array",
      history: "Array",
    },
    ["!user"],
  ],
  watch_history: [
    { user: 48, video: 96, watched: "Datetime" },
    ["!user,video", "user,watched"],
  ],
  submissions: [
    {
      user: 48,
      url: 512,
      kind: 16,
      category: 64,
      reason: "Text",
      status: 24,
      notes: "Text",
    },
    ["user", "status"],
  ],
  reports: [
    {
      user: 48,
      video: 96,
      reason: 128,
      description: "Text",
      status: 24,
      notes: "Text",
    },
    ["user", "status"],
  ],
  settings: [{ value: "Text" }, []],
};
async function ensure(read, create) {
  try {
    return await read();
  } catch (e) {
    if (e.code !== 404) throw e;
    return create();
  }
}
async function ready(read) {
  for (let i = 0; i < 120; i++) {
    const x = await read();
    if (x.status === "available") return;
    if (x.status === "failed" || x.status === "stuck")
      throw Error(x.error || x.key);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw Error("Timed out. Retry setup.");
}
await ensure(
  () => db.get({ databaseId }),
  () => db.create({ databaseId, name: "WorthScroll" }),
);
for (const [tableId, [fields, indexes]] of Object.entries(schema)) {
  const t = { databaseId, tableId };
  const table = await ensure(
    () => db.getTable(t),
    () =>
      db.createTable({
        ...t,
        name: tableId,
        permissions: [],
        rowSecurity: false,
      }),
  );
  if (table.$permissions.length || table.rowSecurity)
    throw Error("Check permissions on " + tableId);
  for (const [key, kind] of Object.entries(fields)) {
    const args = { ...t, key, required: false };
    const read = () => db.getColumn({ ...t, key });
    const array = kind === "Array";
    const column = await ensure(read, () =>
      typeof kind === "number" || array
        ? db.createVarcharColumn({ ...args, size: array ? 96 : kind, array })
        : db["create" + kind + "Column"](args),
    );
    if (
      Boolean(column.array) !== array ||
      (typeof kind === "number" && column.size !== kind)
    )
      throw Error("Column mismatch " + key);
    await ready(read);
  }
  for (const spec of indexes) {
    const columns = spec.replace("!", "").split(","),
      key = "idx_" + columns.join("_"),
      read = () => db.getIndex({ ...t, key });
    await ensure(read, () =>
      db.createIndex({
        ...t,
        key,
        columns,
        type: spec.startsWith("!")
          ? TablesDBIndexType.Unique
          : TablesDBIndexType.Key,
      }),
    );
    await ready(read);
  }
  console.log("Ready", tableId);
}
console.log("Tables ready. Create categories in /admin.");
