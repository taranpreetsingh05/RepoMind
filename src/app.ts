import express from "express";
import repoRoutes from "./routes/repo.routes.js";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.send("api is running");
});

app.use("/repo", repoRoutes);

export default app;
