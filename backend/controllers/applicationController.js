// backend/controllers/applicationController.js
// Firestore collection: "applications"
// Doc fields: { uid, companyName, appliedTitle, applyDate, location, status, notes, jobDescription, jobUrl,
//               interviewDate, followUpDate, recruiterName, recruiterEmail, recruiterPhone,
//               profile, createdAt, updatedAt }
//
// `profile` = the CV content snapshot of THIS application only.
// Every application keeps its own CV, so editing one application never changes another.

const { db, admin } = require("../config/firebaseAdmin");

const COLLECTION = "applications";
const PROFILES = "profiles";

// Keep in sync with APPLICATION_STATUSES in the frontend (models/application.model.ts)
const STATUSES = ["Applied", "Interview", "Offer", "Accepted", "Rejected", "Withdrawn", "No response"];

// Firestore document hard limit is 1 MiB -> keep the CV snapshot safely below it
const MAX_PROFILE_BYTES = 900 * 1024;

// The table / board only need these. Every application also stores a full CV snapshot (photo as base64 -> up to ~1 MB)
// and the job description; asking Firestore for just these fields keeps the list fast however many applications exist.
const LIST_FIELDS = [
  "uid", "companyName", "appliedTitle", "applyDate", "location", "status", "notes",
  "jobUrl", "interviewDate", "followUpDate", "recruiterName", "createdAt", "updatedAt",
];

// Only these fields can be written by the client (everything else is ignored)
const ALLOWED_FIELDS = [
  "companyName", "appliedTitle", "applyDate", "location", "status", "notes", "jobDescription",
  "jobUrl", "interviewDate", "followUpDate", "recruiterName", "recruiterEmail", "recruiterPhone", "profile",
];
const TEXT_LIMITS = {
  companyName: 300, appliedTitle: 300, location: 300, notes: 20000, jobDescription: 100000,
  jobUrl: 2000, recruiterName: 200, recruiterEmail: 200, recruiterPhone: 50,
};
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
  return { data };
};

/**
 * The document reference IF it belongs to this user, else null.
 * Reads only `uid` (field mask) so a 1 MB CV snapshot is not downloaded just to check ownership.
 */
const getOwnedRef = async (id, uid) => {
  const ref = db.collection(COLLECTION).doc(id);
  const [snap] = await db.getAll(ref, { fieldMask: ["uid"] });
  return snap.exists && snap.get("uid") === uid ? ref : null;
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

    const payload = {
      ...data,
      uid,
      status: data.status || "Applied",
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

    const ref = await getOwnedRef(id, uid);
    if (!ref) return res.status(404).json({ message: "Application not found." });

    const { data, error, tooLarge } = sanitizeBody(req.body);
    if (error) return res.status(tooLarge ? 413 : 400).json({ message: error });

    await ref.update({ ...data, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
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

    const ref = await getOwnedRef(id, uid);
    if (!ref) return res.status(404).json({ message: "Application not found." });

    await ref.delete();
    res.status(200).json({ message: "Application deleted successfully." });
  } catch (error) {
    console.error("deleteApplication error:", error);
    res.status(500).json({ message: "Failed to delete application.", error: error.message });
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
