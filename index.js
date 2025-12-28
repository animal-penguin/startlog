const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");
const db = require("./db");

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

const SECRET = "dev-secret";

// 認証
function requireJWT(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.redirect("/");

  try {
    const payload = jwt.verify(token, SECRET);
    req.userId = payload.userId;
    next();
  } catch {
    res.redirect("/");
  }
}

// 画面
app.get("/", (_, res) => res.sendFile(path.join(__dirname, "views/login.html")));
app.get("/register", (_, res) => res.sendFile(path.join(__dirname, "views/register.html")));
app.get("/dashboard", requireJWT, (_, res) =>
  res.sendFile(path.join(__dirname, "views/dashboard.html"))
);

// 登録
app.post("/register", async (req, res) => {
  const hash = await bcrypt.hash(req.body.password, 10);
  db.run(
    "INSERT INTO users (username, password_hash) VALUES (?,?)",
    [req.body.username, hash],
    () => res.redirect("/")
  );
});

// ログイン
app.post("/login", (req, res) => {
  db.get(
    "SELECT * FROM users WHERE username = ?",
    [req.body.username],
    async (_, user) => {
      if (!user) return res.send("NG");

      const ok = await bcrypt.compare(req.body.password, user.password_hash);
      if (!ok) return res.send("NG");

      const token = jwt.sign({ userId: user.id }, SECRET);
      res.cookie("token", token, { httpOnly: true });
      res.redirect("/dashboard");
    }
  );
});

// タスク作成
app.post("/task", requireJWT, (req, res) => {
  db.run(
    "INSERT INTO tasks (user_id, title, created_at) VALUES (?,?,?)",
    [req.userId, req.body.title, Date.now()],
    () => res.redirect("/dashboard")
  );
});

// タスク開始
app.post("/start/:id", requireJWT, (req, res) => {
  db.get(
    "SELECT created_at FROM tasks WHERE id = ?",
    [req.params.id],
    (_, task) => {
      const delay = Math.floor((Date.now() - task.created_at) / 1000);
      db.run(
        "INSERT INTO start_logs (task_id, started_at, delay_seconds) VALUES (?,?,?)",
        [req.params.id, Date.now(), delay],
        () => res.redirect("/dashboard")
      );
    }
  );
});

app.listen(3000, () => console.log("http://localhost:3000"));
