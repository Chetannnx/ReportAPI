// ==============================
// 🔥 IMPORTS
// ==============================
const express = require("express");
const sql = require("mssql/msnodesqlv8");
const cors = require("cors");
const axios = require("axios");

const app = express();
app.use(express.json());
app.use(cors());

// ==============================
// 🔥 CONFIG
// ==============================
const PORT = 3000;

// 🔹 SQL CONFIG
const dbConfig = {
    server: "DESKTOP-EQ55Q8H\\SQLEXPRESS",
    database: "OP",
    driver: "msnodesqlv8",
    options: {
        trustedConnection: true
    }
};

// 🔹 JASPER CONFIG ✅ (FIXED)
const JASPER_CONFIG = {
    url: "http://192.168.1.24:8080/jasperserver/rest_v2/reports/OP/OP.pdf",
    username: "jasperadmin",
    password: "jasperadmin",
    timeout: 60000
};

// ==============================
// 🔥 DB CONNECTION
// ==============================
let pool;

async function connectDB() {
    try {
        pool = await sql.connect(dbConfig);
        console.log("✅ Connected to SQL Server");
    } catch (err) {
        console.error("❌ DB Connection Failed:", err);
        process.exit(1);
    }
}

// ==============================
// 🔥 API: GET CARD MASTER DATA
// ==============================
app.get("/api/alarm-report", async (req, res) => {
    try {
        if (!pool) {
            return res.status(500).json({ error: "DB not connected" });
        }

        const result = await pool.request().query(`
            SELECT 
                CARD_NO,
                CARD_STATUS
            FROM CARD_MASTER
            ORDER BY CARD_NO
        `);

        res.json(result.recordset);

    } catch (err) {
        console.error("❌ API ERROR:", err);
        res.status(500).json({ error: "Failed to fetch data" });
    }
});

// ==============================
// 🔥 API: JASPER PDF REPORT (FIXED)
// ==============================
app.get("/api/alarm-report-pdf", async (req, res) => {
    try {
        console.log("🔐 Logging into Jasper...");

        // LOGIN
        const loginRes = await axios.post(
            "http://192.168.1.24:8080/jasperserver/rest/login",
            null,
            {
                params: {
                    j_username: "jasperadmin",
                    j_password: "jasperadmin"
                }
            }
        );

        // 🔥 EXTRACT ONLY JSESSIONID
        const cookies = loginRes.headers["set-cookie"];
        const jsession = cookies.find(c => c.startsWith("JSESSIONID"));

        if (!jsession) {
            throw new Error("JSESSIONID not found");
        }

        console.log("✅ Session:", jsession);

        // FETCH REPORT
        const reportRes = await axios.get(
  "http://192.168.1.24:8080/jasperserver/flow.html",
  {
    responseType: "arraybuffer",
    params: {
      _flowId: "viewReportFlow",
      reportUnit: "/reports/OP/OP",
      output: "pdf",
      j_username: "jasperadmin",
      j_password: "jasperadmin"
    },
    timeout: 60000
  }
);

        console.log("✅ Report fetched");

        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": "inline; filename=Report.pdf"
        });

        res.send(reportRes.data);

    } catch (err) {
        console.error("❌ FINAL ERROR:");

        if (err.response) {
            console.error("Status:", err.response.status);
            console.error("Data:", err.response.data.toString());
        } else {
            console.error(err.message);
        }

        res.status(500).send("Jasper Report Failed");
    }
});

// ==============================
// 🔥 HEALTH CHECK
// ==============================
app.get("/", (req, res) => {
    res.send("🔥 Card Master API Running");
});

// ==============================
// 🔥 START SERVER
// ==============================
app.listen(PORT, async () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    await connectDB();
});