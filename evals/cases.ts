export type Case = { name: string; file: string; code: string; bugLines: number[] };

export const cases: Case[] = [
  // ---------- BUGGY (12) ----------
  { name: "sql-injection", file: "db.js", bugLines: [2], code: `function getUser(db, id) {
  return db.query("SELECT * FROM users WHERE id = " + id);
}` },
  { name: "off-by-one", file: "sum.js", bugLines: [3, 4], code: `function sum(nums) {
  let total = 0;
  for (let i = 0; i <= nums.length; i++) {
    total += nums[i];
  }
  return total;
}` },
  { name: "hardcoded-secret", file: "api.js", bugLines: [1], code: `const API_KEY = "sk-live-9f8a7b6c5d4e3f2a1b0c";
function callApi(path) {
  return fetch("https://api.example.com" + path, { headers: { Authorization: API_KEY } });
}` },
  { name: "undefined-variable", file: "add.js", bugLines: [2], code: `function add(a, b) {
  return a + c;
}` },
  { name: "null-deref", file: "user.js", bugLines: [2], code: `function getEmail(user) {
  return user.profile.email.toLowerCase();
}` },
  { name: "missing-await", file: "save.js", bugLines: [2, 3], code: `async function saveUser(db, user) {
  db.insert(user);
  return { ok: true };
}` },
  { name: "assignment-in-if", file: "auth.js", bugLines: [2], code: `function isAdmin(user) {
  if (user.role = "admin") {
    return true;
  }
  return false;
}` },
  { name: "divide-by-zero", file: "avg.js", bugLines: [4], code: `function average(nums) {
  let sum = 0;
  for (const n of nums) sum += n;
  return sum / nums.length;
}` },
  { name: "command-injection", file: "ping.js", bugLines: [3], code: `const { exec } = require("child_process");
function ping(host) {
  exec("ping -c 1 " + host, (err, out) => console.log(out));
}` },
  { name: "infinite-loop", file: "count.js", bugLines: [2, 3], code: `function countdown(n) {
  while (n > 0) {
    console.log(n);
  }
}` },
  { name: "xss-innerhtml", file: "render.js", bugLines: [2], code: `function render(userInput) {
  document.getElementById("out").innerHTML = userInput;
}` },
  { name: "hardcoded-password", file: "login.js", bugLines: [2], code: `function login(user, pass) {
  if (pass == "admin123") {
    return true;
  }
  return false;
}` },

  // ---------- CLEAN (8) ----------
  { name: "clean-add", file: "add2.js", bugLines: [], code: `function add(a, b) {
  return a + b;
}` },
  { name: "clean-sum", file: "sum2.js", bugLines: [], code: `function sum(nums) {
  let total = 0;
  for (let i = 0; i < nums.length; i++) {
    total += nums[i];
  }
  return total;
}` },
  { name: "clean-param-query", file: "db2.js", bugLines: [], code: `function getUser(db, id) {
  return db.query("SELECT * FROM users WHERE id = $1", [id]);
}` },
  { name: "clean-env-key", file: "api2.js", bugLines: [], code: `const API_KEY = process.env.API_KEY;
function callApi(path) {
  return fetch("https://api.example.com" + path, { headers: { Authorization: API_KEY } });
}` },
  { name: "clean-debounce", file: "debounce.js", bugLines: [], code: `function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}` },
  { name: "clean-async", file: "save2.js", bugLines: [], code: `async function saveUser(db, user) {
  await db.insert(user);
  return { ok: true };
}` },
  { name: "clean-safe-average", file: "avg2.js", bugLines: [], code: `function average(nums) {
  if (nums.length === 0) return 0;
  let sum = 0;
  for (const n of nums) sum += n;
  return sum / nums.length;
}` },
  { name: "clean-textcontent", file: "render2.js", bugLines: [], code: `function render(userInput) {
  document.getElementById("out").textContent = userInput;
}` },
];