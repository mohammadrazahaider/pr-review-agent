import "dotenv/config";
import express from "express";
import crypto from "crypto";

const app = express();
app.use(express.raw({ type: "application/json" }));

app.post("/webhook", (req, res) => {
  const sig = req.headers["x-hub-signature-256"] as string;
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", process.env.WEBHOOK_SECRET!)
      .update(req.body)
      .digest("hex");

  if (
    !sig ||
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return res.status(401).send("Invalid signature");
  }

  const event = req.headers["x-github-event"];
  const payload = JSON.parse(req.body.toString());
  if (event === "pull_request") {
    console.log(
      payload.action,
      payload.pull_request.number,
      payload.repository.full_name
    );
  }
  res.status(200).send("ok");
});

app.get("/", (_req, res) => res.send("PR Review Agent running"));

app.listen(3000, () => console.log("Listening on 3000"));