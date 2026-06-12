const express = require("express");
const cors = require("cors");
const db = require("./database");

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json());

const INCIDENT_TYPES = {
  violence: "暴力伤医",
  gathering: "现场聚众医闹",
  online: "网络医闹",
  threat: "扬言威胁",
};

const STATUS_MAP = {
  reported: "已上报",
  responding: "联动响应中",
  investigating: "调查中",
  closed: "已结案",
};

const URGENCY_MAP = {
  critical: "特急",
  high: "紧急",
  medium: "较重",
  normal: "一般",
};

const URGENCY_ORDER = { critical: 0, high: 1, medium: 2, normal: 3 };

app.get("/api/incidents", (req, res) => {
  const { status, type, hospital, keyword, sort } = req.query;

  let sql = "SELECT * FROM incidents WHERE 1=1";
  const params = [];

  if (status && status !== "all") {
    sql += " AND status = ?";
    params.push(status);
  }
  if (type && type !== "all") {
    sql += " AND type = ?";
    params.push(type);
  }
  if (hospital && hospital !== "all") {
    sql += " AND hospital = ?";
    params.push(hospital);
  }
  if (keyword) {
    sql += " AND (description LIKE ? OR incident_no LIKE ? OR hospital LIKE ?)";
    const kw = `%${keyword}%`;
    params.push(kw, kw, kw);
  }

  sql += " ORDER BY report_time DESC";

  const incidents = db.prepare(sql).all(...params);

  if (sort === "urgency") {
    incidents.sort((a, b) => {
      const ua = URGENCY_ORDER[a.urgency_level] ?? 99;
      const ub = URGENCY_ORDER[b.urgency_level] ?? 99;
      if (ua !== ub) return ua - ub;
      return new Date(b.report_time) - new Date(a.report_time);
    });
  }

  const result = incidents.map((inc) => ({
    ...inc,
    type_text: INCIDENT_TYPES[inc.type] || inc.type,
    status_text: STATUS_MAP[inc.status] || inc.status,
    urgency_text: URGENCY_MAP[inc.urgency_level] || inc.urgency_level,
  }));

  res.json({ list: result, total: result.length });
});

app.get("/api/incidents/:id", (req, res) => {
  const { id } = req.params;
  const incident = db.prepare("SELECT * FROM incidents WHERE id = ?").get(id);

  if (!incident) {
    return res.status(404).json({ error: "事件不存在" });
  }

  const logs = db
    .prepare(
      "SELECT * FROM disposition_logs WHERE incident_id = ? ORDER BY created_at ASC",
    )
    .all(id);
  const opinions = db
    .prepare(
      "SELECT * FROM public_opinions WHERE incident_id = ? ORDER BY created_at DESC",
    )
    .all(id);

  res.json({
    ...incident,
    type_text: INCIDENT_TYPES[incident.type] || incident.type,
    status_text: STATUS_MAP[incident.status] || incident.status,
    urgency_text: URGENCY_MAP[incident.urgency_level] || incident.urgency_level,
    logs: logs.map((l) => ({
      ...l,
      status_text: STATUS_MAP[l.status] || l.status,
    })),
    opinions,
  });
});

app.post("/api/incidents", (req, res) => {
  const {
    type,
    hospital,
    department,
    description,
    injury_impact,
    urgency_level,
    reporter,
  } = req.body;

  if (!type || !hospital || !department || !description || !reporter) {
    return res.status(400).json({ error: "缺少必要字段" });
  }

  const dateStr = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "")
    .slice(2);
  const prefix = "YL" + dateStr;
  const last = db
    .prepare(
      "SELECT incident_no FROM incidents WHERE incident_no LIKE ? ORDER BY id DESC LIMIT 1",
    )
    .get(prefix + "%");
  let seq = "001";
  if (last) {
    const num = parseInt(last.incident_no.slice(-3)) + 1;
    seq = String(num).padStart(3, "0");
  }
  const incident_no = prefix + seq;

  const info = db
    .prepare(
      `
    INSERT INTO incidents 
    (incident_no, type, hospital, department, description, injury_impact, urgency_level, reporter)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(
      incident_no,
      type,
      hospital,
      department,
      description,
      injury_impact || "",
      urgency_level || "normal",
      reporter,
    );

  const incidentId = info.lastInsertRowid;

  db.prepare(
    `
    INSERT INTO disposition_logs (incident_id, status, action, department, operator, remark)
    VALUES (?, 'reported', '接报', ?, ?, ?)
  `,
  ).run(incidentId, "值班室", reporter, "值班人员接报登记");

  const newIncident = db
    .prepare("SELECT * FROM incidents WHERE id = ?")
    .get(incidentId);
  res.status(201).json({
    ...newIncident,
    type_text: INCIDENT_TYPES[newIncident.type] || newIncident.type,
    status_text: STATUS_MAP[newIncident.status] || newIncident.status,
    urgency_text:
      URGENCY_MAP[newIncident.urgency_level] || newIncident.urgency_level,
  });
});

const VALID_TRANSITIONS = {
  reported: ["responding"],
  responding: ["investigating"],
  investigating: ["closed"],
  closed: [],
};

app.post("/api/incidents/:id/disposition", (req, res) => {
  const { id } = req.params;
  const { status, action, department, operator, remark } = req.body;

  if (!status || !action || !department || !operator) {
    return res.status(400).json({ error: "缺少必要字段" });
  }

  const incident = db.prepare("SELECT * FROM incidents WHERE id = ?").get(id);
  if (!incident) {
    return res.status(404).json({ error: "事件不存在" });
  }

  const allowed = VALID_TRANSITIONS[incident.status];
  if (!allowed || !allowed.includes(status)) {
    const statusText = STATUS_MAP[status] || status;
    const currentText = STATUS_MAP[incident.status] || incident.status;
    return res.status(400).json({
      error: `状态流转不合法：当前状态「${currentText}」不可流转至「${statusText}」，仅允许 ${allowed.map((s) => "「" + STATUS_MAP[s] + "」").join("→")}`,
    });
  }

  const now = new Date().toISOString().replace("T", " ").slice(0, 19);

  let updateSql = "UPDATE incidents SET status = ?, updated_at = ?";
  const updateParams = [status, now];

  if (status === "responding" && !incident.response_time) {
    updateSql += ", response_time = ?";
    updateParams.push(now);
  }
  if (status === "investigating" && !incident.investigate_time) {
    updateSql += ", investigate_time = ?";
    updateParams.push(now);
  }
  if (status === "closed") {
    updateSql += ", close_time = ?";
    updateParams.push(now);
  }

  updateSql += " WHERE id = ?";
  updateParams.push(id);

  db.prepare(updateSql).run(...updateParams);

  db.prepare(
    `
    INSERT INTO disposition_logs (incident_id, status, action, department, operator, remark)
    VALUES (?, ?, ?, ?, ?, ?)
  `,
  ).run(id, status, action, department, operator, remark || "");

  const updated = db.prepare("SELECT * FROM incidents WHERE id = ?").get(id);
  const logs = db
    .prepare(
      "SELECT * FROM disposition_logs WHERE incident_id = ? ORDER BY created_at ASC",
    )
    .all(id);

  res.json({
    ...updated,
    type_text: INCIDENT_TYPES[updated.type] || updated.type,
    status_text: STATUS_MAP[updated.status] || updated.status,
    urgency_text: URGENCY_MAP[updated.urgency_level] || updated.urgency_level,
    logs: logs.map((l) => ({
      ...l,
      status_text: STATUS_MAP[l.status] || l.status,
    })),
  });
});

app.post("/api/incidents/:id/opinions", (req, res) => {
  const { id } = req.params;
  const { title, url, platform, spread_count, spread_level, found_time } =
    req.body;

  if (!title || !url) {
    return res.status(400).json({ error: "缺少必要字段" });
  }

  const incident = db.prepare("SELECT id FROM incidents WHERE id = ?").get(id);
  if (!incident) {
    return res.status(404).json({ error: "事件不存在" });
  }

  const info = db
    .prepare(
      `
    INSERT INTO public_opinions (incident_id, title, url, platform, spread_count, spread_level, found_time)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(
      id,
      title,
      url,
      platform || "",
      spread_count || 0,
      spread_level || "medium",
      found_time || null,
    );

  const newOpinion = db
    .prepare("SELECT * FROM public_opinions WHERE id = ?")
    .get(info.lastInsertRowid);
  res.status(201).json(newOpinion);
});

app.get("/api/hospitals", (req, res) => {
  const hospitals = db.prepare("SELECT * FROM hospitals ORDER BY name").all();
  res.json(hospitals);
});

app.get("/api/departments", (req, res) => {
  const departments = db
    .prepare("SELECT * FROM departments ORDER BY name")
    .all();
  res.json(departments);
});

app.get("/api/stats/by-type", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT type, COUNT(*) as count,
           AVG(CASE WHEN status = 'closed' THEN CAST((julianday(close_time) - julianday(report_time)) * 24 AS REAL) END) as avg_hours
    FROM incidents
    GROUP BY type
    ORDER BY count DESC
  `,
    )
    .all();

  const result = rows.map((r) => ({
    type: r.type,
    type_text: INCIDENT_TYPES[r.type] || r.type,
    count: r.count,
    avg_hours: r.avg_hours ? Number(r.avg_hours.toFixed(1)) : 0,
  }));

  res.json(result);
});

app.get("/api/stats/by-hospital", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT hospital, COUNT(*) as count,
           AVG(CASE WHEN status = 'closed' THEN CAST((julianday(close_time) - julianday(report_time)) * 24 AS REAL) END) as avg_hours
    FROM incidents
    GROUP BY hospital
    ORDER BY count DESC
  `,
    )
    .all();

  const result = rows.map((r) => ({
    hospital: r.hospital,
    count: r.count,
    avg_hours: r.avg_hours ? Number(r.avg_hours.toFixed(1)) : 0,
  }));

  res.json(result);
});

app.get("/api/stats/overview", (req, res) => {
  const total = db
    .prepare("SELECT COUNT(*) as count FROM incidents")
    .get().count;
  const pending = db
    .prepare("SELECT COUNT(*) as count FROM incidents WHERE status != 'closed'")
    .get().count;
  const critical = db
    .prepare(
      "SELECT COUNT(*) as count FROM incidents WHERE urgency_level = 'critical' AND status != 'closed'",
    )
    .get().count;
  const closed = db
    .prepare("SELECT COUNT(*) as count FROM incidents WHERE status = 'closed'")
    .get().count;

  const avgHoursRow = db
    .prepare(
      `
    SELECT AVG(CAST((julianday(close_time) - julianday(report_time)) * 24 AS REAL)) as avg_hours
    FROM incidents WHERE status = 'closed'
  `,
    )
    .get();

  res.json({
    total,
    pending,
    critical,
    closed,
    avg_hours: avgHoursRow.avg_hours
      ? Number(avgHoursRow.avg_hours.toFixed(1))
      : 0,
  });
});

app.get("/api/dict", (req, res) => {
  res.json({
    types: Object.entries(INCIDENT_TYPES).map(([value, label]) => ({
      value,
      label,
    })),
    statuses: Object.entries(STATUS_MAP).map(([value, label]) => ({
      value,
      label,
    })),
    urgencies: Object.entries(URGENCY_MAP).map(([value, label]) => ({
      value,
      label,
    })),
  });
});

app.listen(PORT, () => {
  console.log(`SafeMed 后端服务运行在 http://localhost:${PORT}`);
});
