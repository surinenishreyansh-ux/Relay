const { DatabaseSync } = require("node:sqlite");
module.exports = function storage(file) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  return {
    user: require("./auth"),
    read(id) {
      return JSON.parse(
        db.prepare("SELECT body FROM workspaces WHERE id=?").get(id)?.body ||
          '{"items":[],"orders":[],"events":[],"imports":[]}',
      );
    },
    save(id, data) {
      db.prepare("INSERT OR REPLACE INTO workspaces VALUES(?,?)").run(
        id,
        JSON.stringify(data),
      );
    },
  };
};
