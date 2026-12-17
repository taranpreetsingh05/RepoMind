import { Router } from "express";
import {
  askRepoHandler,
  parseRepoHandler,
  searchRepoHandler,
} from "../controllers/repo.controller.js";

const router = Router();

router.post("/parse", parseRepoHandler);
router.post("/search", searchRepoHandler);
router.post("/ask", askRepoHandler);

export default router;
