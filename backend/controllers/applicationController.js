// backend/controllers/applicationController.js
// Firestore collection: "applications"
// Doc fields: { uid, companyName, appliedTitle, applyDate, location, status, notes, jobDescription, jobUrl,
//               interviewDate, followUpDate, recruiterName, recruiterEmail, recruiterPhone,
//               workType, source, expectedSalary, offeredSalary, coverLetter, letterRecipient, letterClosing,
//               statusHistory: [{ status, at }], profile, createdAt, updatedAt }
//
// `profile` = the CV content snapshot of THIS application only.
// Every application keeps its own CV, so editing one application never changes another.

const { db, admin } = require("../config/firebaseAdmin");

const COLLECTION = "applications";
const PROFILES = "profiles";

// Keep in sync with APPLICATION_STATUSES in the frontend (models/application.model.ts)
const STATUSES = ["Applied", "Interview", "Offer", "Accepted", "Rejected", "Withdrawn", "No response"];

// Keep in sync with WORK_TYPES / APPLICATION_SOURCES in the frontend (models/application.model.ts)
const WORK_TYPES = ["Remote", "Hybrid", "On-site"];
const SOURCES = ["LinkedIn", "Referral", "Company site", "Job board", "Recruiter", "Other"];
// how the cover letter ends (frontend: LETTER_CLOSINGS)
const CLOSINGS = ["Kind regards", "Best regards", "Sincerely", "Yours sincerely", "Yours faithfully", "Respectfully"];

// Firestore document hard limit is 1 MiB -> keep the CV snapshot safely below it
const MAX_PROFILE_BYTES = 900 * 1024;

// The table / board only need these. Every application also stores a full CV snapshot (photo as base64 -> up to ~1 MB)
// and the job description; asking Firestore for just these fields keeps the list fast however many applications exist.
const LIST_FIELDS = [
  "uid", "companyName", "appliedTitle", "applyDate", "location", "status", "notes",
  "jobUrl", "interviewDate", "followUpDate", "recruiterName", "workType", "source",
  "expectedSalary", "offeredSalary", "createdAt", "updatedAt",
];

// Only these fields can be written by the client (everything else is ignored)
const ALLOWED_FIELDS = [
  "companyName", "appliedTitle", "applyDate", "location", "status", "notes", "jobDescription",
  "jobUrl", "interviewDate", "followUpDate", "recruiterName", "recruiterEmail", "recruiterPhone",
  "workType", "source", "expectedSalary", "offeredSalary", "coverLetter", "letterRecipient", "letterClosing", "profile",
];   // note: statusHistory is NOT here — only the server writes it
const TEXT_LIMITS = {
  companyName: 300, appliedTitle: 300, location: 300, notes: 20000, jobDescription: 100000, coverLetter: 30000,
  jobUrl: 2000, recruiterName: 200, recruiterEmail: 200, recruiterPhone: 50, expectedSalary: 100, offeredSalary: 100, letterRecipient: 200,
};
const MAX_HISTORY = 100;
// stay under Firestore's 1 MiB document limit even when profile + job description + cover letter are all big
const MAX_BODY_BYTES = 1000 * 1000;
const DATE_FIELDS = ["applyDate", "interviewDate", "followUpDate"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate + clean the body. Returns { error } or { data }.
 * - only known fields are kept; text fields must be strings of a sane length; dates are YYYY-MM-DD (or empty)
 * - status must be one of STATUSES; the job link may only be http(s)
 * - profile must be a plain object and small enough for Firestore
 */
const sanitizeBody = (body) => {
  const data = {};
  for (const key of ALLOWED_FIELDS) {
    if (body && body[key] !== undefined) data[key] = body[key];
  }

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (data[key] === undefined) continue;
    if (typeof data[key] !== "string") return { error: `${key} must be a string.` };
    if (data[key].length > max) return { error: `${key} is too long (max ${max} characters).` };
  }

  for (const key of DATE_FIELDS) {
    if (data[key] === undefined || data[key] === "") continue;
    if (typeof data[key] !== "string" || !DATE_RE.test(data[key])) {
      return { error: `${key} must be a date like 2026-11-24.` };
    }
  }

  if (data.status !== undefined && !STATUSES.includes(data.status)) {
    return { error: `status must be one of: ${STATUSES.join(", ")}.` };
  }

  if (data.workType !== undefined && data.workType !== "" && !WORK_TYPES.includes(data.workType)) {
    return { error: `workType must be one of: ${WORK_TYPES.join(", ")}.` };
  }
  if (data.source !== undefined && data.source !== "" && !SOURCES.includes(data.source)) {
    return { error: `source must be one of: ${SOURCES.join(", ")}.` };
  }

  if (data.letterClosing !== undefined && data.letterClosing !== "" && !CLOSINGS.includes(data.letterClosing)) {
    return { error: `letterClosing must be one of: ${CLOSINGS.join(", ")}.` };
  }

  if (data.jobUrl && /^[a-z][a-z0-9+.-]*:/i.test(data.jobUrl) && !/^https?:\/\//i.test(data.jobUrl)) {
    return { error: "Job link must start with http:// or https://" };
  }

  if (data.profile !== undefined) {
    const p = data.profile;
    if (p === null || typeof p !== "object" || Array.isArray(p)) {
      return { error: "profile must be an object." };
    }
    const profile = { ...p };
    delete profile.id;
    delete profile.uid;
    delete profile.updatedAt;

    if (Buffer.byteLength(JSON.stringify(profile), "utf8") > MAX_PROFILE_BYTES) {
      return { error: "CV data is too large. Please use a smaller photo.", tooLarge: true };
    }
    data.profile = profile;
  }

  if (Buffer.byteLength(JSON.stringify(data), "utf8") > MAX_BODY_BYTES) {
    return { error: "This application is too large to save (CV + job description + cover letter). Use a smaller photo or shorter texts.", tooLarge: true };
  }
  return { data };
};

/**
 * { ref, current } IF the document belongs to this user, else null.
 * Reads only a few light fields (field mask) so a 1 MB CV snapshot is not downloaded just to check ownership / status.
 */
const getOwned = async (id, uid) => {
  const ref = db.collection(COLLECTION).doc(id);
  const [snap] = await db.getAll(ref, { fieldMask: ["uid", "status", "statusHistory", "createdAt"] });
  if (!snap.exists || snap.get("uid") !== uid) return null;
  return { ref, current: snap.data() };
};

const toIso = (v) => (v && typeof v.toDate === "function" ? v.toDate().toISOString() : typeof v === "string" ? v : null);

// "<p>React &amp; Node</p>" -> "React & Node"
const htmlToText = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** a short piece of the text around the first search term that occurs in it (or "") */
const snippetFor = (text, terms) => {
  const lower = text.toLowerCase();
  const hits = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0);
  if (!hits.length) return "";
  const i = Math.min(...hits);
  const start = Math.max(0, i - 50);
  const end = Math.min(text.length, i + 100);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
};

// Firestore Timestamps -> ISO strings (top level only), so the data can be written to a JSON file
const plain = (data) =>
  Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v && typeof v.toDate === "function" ? v.toDate().toISOString() : v])
  );

// CREATE
exports.createApplication = async (req, res) => {
  try {
    const uid = req.user.uid;
    const { data, error, tooLarge } = sanitizeBody(req.body);
    if (error) return res.status(tooLarge ? 413 : 400).json({ message: error });

    const status = data.status || "Applied";
    const payload = {
      ...data,
      uid,
      status,
      statusHistory: [{ status, at: new Date().toISOString() }],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection(COLLECTION).add(payload);
    res.status(201).json({ id: docRef.id, message: "Application created." });
  } catch (error) {
    console.error("createApplication error:", error);
    res.status(500).json({ message: "Failed to create application.", error: error.message });
  }
};

// READ ALL (logged-in user's own applications)
exports.getMyApplications = async (req, res) => {
  try {
    const uid = req.user.uid;
    const snapshot = await db.collection(COLLECTION).where("uid", "==", uid).select(...LIST_FIELDS).get();
    const applications = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    // Newest first (client already has all data; sort by applyDate desc)
    applications.sort((a, b) => (b.applyDate || "").localeCompare(a.applyDate || ""));

    res.status(200).json(applications);
  } catch (error) {
    console.error("getMyApplications error:", error);
    res.status(500).json({ message: "Failed to fetch applications.", error: error.message });
  }
};

// READ ONE (for edit / view page)
exports.getApplicationById = async (req, res) => {
  try {
    const uid = req.user.uid;
    const { id } = req.params;

    const doc = await db.collection(COLLECTION).doc(id).get();
    if (!doc.exists || doc.data().uid !== uid) {
      return res.status(404).json({ message: "Application not found." });
    }

    res.status(200).json({ id: doc.id, ...doc.data() });
  } catch (error) {
    console.error("getApplicationById error:", error);
    res.status(500).json({ message: "Failed to fetch application.", error: error.message });
  }
};

// UPDATE (also used by the board: PATCH { status })
exports.updateApplication = async (req, res) => {
  try {
    const uid = req.user.uid;
    const { id } = req.params;

    const owned = await getOwned(id, uid);
    if (!owned) return res.status(404).json({ message: "Application not found." });

    const { data, error, tooLarge } = sanitizeBody(req.body);
    if (error) return res.status(tooLarge ? 413 : 400).json({ message: error });

    // status changed -> add it to the history (older applications without a history get their previous status as first entry)
    const { current } = owned;
    if (data.status && data.status !== current.status) {
      const history = Array.isArray(current.statusHistory) && current.statusHistory.length
        ? current.statusHistory
        : [{ status: current.status, at: toIso(current.createdAt) || new Date().toISOString() }];
      data.statusHistory = [...history, { status: data.status, at: new Date().toISOString() }].slice(-MAX_HISTORY);
    }

    await owned.ref.update({ ...data, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    res.status(200).json({ message: "Application updated successfully." });
  } catch (error) {
    console.error("updateApplication error:", error);
    res.status(500).json({ message: "Failed to update application.", error: error.message });
  }
};

// DELETE
exports.deleteApplication = async (req, res) => {
  try {
    const uid = req.user.uid;
    const { id } = req.params;

    const owned = await getOwned(id, uid);
    if (!owned) return res.status(404).json({ message: "Application not found." });

    await owned.ref.delete();
    res.status(200).json({ message: "Application deleted successfully." });
  } catch (error) {
    console.error("deleteApplication error:", error);
    res.status(500).json({ message: "Failed to delete application.", error: error.message });
  }
};

// SEARCH: "react" finds every application whose company, title, location, source, recruiter, notes OR job description
// contains it (all words must appear). Firestore has no full-text search, so we read only the text fields of this
// user's applications (not the heavy CV snapshot) and match here. Returns [{ id, snippet }] (snippet = text around the hit in the JD).
const SEARCH_FIELDS = ["companyName", "appliedTitle", "location", "source", "workType", "recruiterName", "notes", "jobDescription"];

exports.searchApplications = async (req, res) => {
  try {
    const uid = req.user.uid;
    const q = String(req.query.q || "").trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean).slice(0, 6);
    if (q.length < 2) return res.status(200).json([]);

    const snapshot = await db.collection(COLLECTION).where("uid", "==", uid).select(...SEARCH_FIELDS).get();
    const results = [];
    for (const doc of snapshot.docs) {
      const d = doc.data();
      const jd = htmlToText(d.jobDescription);
      const haystack = [d.companyName, d.appliedTitle, d.location, d.source, d.workType, d.recruiterName, d.notes, jd].join(" ").toLowerCase();
      if (terms.every((t) => haystack.includes(t))) results.push({ id: doc.id, snippet: snippetFor(jd, terms) });
    }
    res.status(200).json(results);
  } catch (error) {
    console.error("searchApplications error:", error);
    res.status(500).json({ message: "Failed to search applications.", error: error.message });
  }
};

// BACKUP: everything this user has (profile + every application with its CV and job description) as one JSON
exports.exportMyData = async (req, res) => {
  try {
    const uid = req.user.uid;
    const [appsSnap, profileDoc] = await Promise.all([
      db.collection(COLLECTION).where("uid", "==", uid).get(),
      db.collection(PROFILES).doc(uid).get(),
    ]);

    const applications = appsSnap.docs.map((doc) => ({ id: doc.id, ...plain(doc.data()) }));
    applications.sort((a, b) => (b.applyDate || "").localeCompare(a.applyDate || ""));

    res.status(200).json({
      app: "resume-builder",
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: profileDoc.exists ? plain(profileDoc.data()) : null,
      applications,
    });
  } catch (error) {
    console.error("exportMyData error:", error);
    res.status(500).json({ message: "Failed to export data.", error: error.message });
  }
};
