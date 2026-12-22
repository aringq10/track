import { Data  } from './lib/data.js';
import express from "express";
import { parseDate, DAYS_6 } from './lib/date.js';
import path from 'node:path';
import cron, { TaskContext } from "node-cron";

const PORT = 4321;

const dir = import.meta.dirname;

const dbPath = process.env.DB_PATH ?? path.join(dir, "../main.db");
const schemaPath = path.join(dir, "../sql/schema.sql");
const viewsPath = path.join(dir, "../views");
const staticPath = path.join(dir, "../public");

const token = process.env.API_TOKEN;
if (!token) throw new Error("API_TOKEN is not set");

const data = new Data(dbPath, schemaPath);

/* express server */

const app = express();

app.locals.basedir = viewsPath;

app.set("views", viewsPath);
app.set("view engine", "pug");

app.use(express.static(staticPath));

app.get('/', (req, res) => {
  const filter = validateParams(req);

  if (filter === null) {
    res.status(400).render("error", { code: 400, message: "Bad Request"});
  } else {
    res.render("index", data.getEntriesView(filter));
  }
});

app.get('/projects', (_, res) => {
  res.render("projects", data.getProjectsView());
})

app.listen(PORT, "0.0.0.0", () => console.log(`listening on http://0.0.0.0:${PORT}`));

function validateParams(req: any): { from: Date, to: Date, timezone: string } | null {
  const s = req.query.startDate;
  const e = req.query.endDate;
  const startDate = typeof s === "string"
    ? parseDate(s)
    : null;
  const endDate = typeof e === "string"
    ? parseDate(e)
    : null;
  const bothUndefined = s === undefined && e === undefined;
  let badRequest =
    (startDate === null || endDate === null) &&
    !bothUndefined;

  if (!badRequest && !bothUndefined) badRequest = startDate!.getTime() > endDate!.getTime();

  const timezone = "+00:00";
  const now = new Date();

  return badRequest ? null : bothUndefined
      ? { from: new Date(now.getTime() - DAYS_6), to: now, timezone }
      : { from: startDate!, to: endDate!, timezone };
}

/* cron */

const job = cron.schedule(
  '*/10 * * * *',
  async () => await data.update(token),
  { name: "toggl-fetch", noOverlap: true }
);

job.once("task:started", () => console.log('scheduler is up'));
job.on("execution:started", (ctx) => console.log(formatLog(ctx, "started")))
job.on("execution:finished", (ctx) => console.log(formatLog(ctx, "finished")))
job.on("execution:failed", (ctx) => console.log(formatLog(ctx, "failed")))

function formatLog(ctx: TaskContext, event: string): string {
  const info = {
    event,
    triggeredAt: ctx.triggeredAt.toISOString(),
    id: ctx.execution?.id,
    startedAt: ctx.execution?.startedAt,
    finishedAt: ctx.execution?.finishedAt,
    error: ctx.execution?.error?.message,
    result: ctx.execution?.result
  }

  return JSON.stringify(info);
}
