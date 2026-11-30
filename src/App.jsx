import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import QRCodeStyling from "qr-code-styling";
import html2pdf from "html2pdf.js";
import {
  API,
  saveRecord,
  updateRecord,
  getRecord,
  listRecords,
  getSettings,
  setDomain,
} from "./api.js";
import "./App.css";
import ajeerLogoImg from "./assets/ajeer-logo.png";
import hrsdStarImg from "./assets/hrsd-star.png";

const FIXED_PERMIT_ID =
  "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzZXJ2aWNlIjoidGFxYXVsIiwiaWQiOiI4MTM0NjI3IiwiaWF0IjoxNzk1NDUyMjg1LCJzdGF0dXMiOiJ2YWxpZCIsInN0YXJ0X2F0IjoiMjAyNi0xMS0yMyIsImVuZF9hdCI6IjIwMjctMDItMjIifQ.gyRh6k7AvrXRZRq2tzfvATN1H5bUAKwZnThveZNL-NE";

const QR_LOOK = {
  type: "canvas",
  margin: 1,
  qrOptions: {
    errorCorrectionLevel: "M",
    mode: "Byte",
  },
  dotsOptions: {
    type: "square",
    color: "#000000",
  },
  cornersSquareOptions: {
    type: "square",
    color: "#000000",
  },
  cornersDotOptions: {
    type: "square",
    color: "#000000",
  },
  backgroundOptions: {
    color: "#FFFFFF",
  },
  imageOptions: {
    hideBackgroundDots: true,
    imageSize: 0,
    margin: 0,
  },
};

function StyledQr({
  value,
  size = 108,
  dark = "#000000",
  className = "cert-qr-box",
}) {
  const box = useRef(null);
  const qr = useRef(null);
  useEffect(() => {
    if (!box.current || !value) return;
    const opts = {
      ...QR_LOOK,
      width: size,
      height: size,
      data: String(value),
      dotsOptions: { ...QR_LOOK.dotsOptions, color: dark },
      cornersSquareOptions: { ...QR_LOOK.cornersSquareOptions, color: dark },
      cornersDotOptions: { ...QR_LOOK.cornersDotOptions, color: dark },
    };
    if (!qr.current) {
      qr.current = new QRCodeStyling(opts);
      qr.current.append(box.current);
    } else {
      qr.current.update(opts);
    }
  }, [value, size, dark]);
  return (
    <div
      className={className}
      ref={box}
      style={{ width: size, height: size }}
    />
  );
}

async function qrPngBlob(value, { size = 1024, dark = "#000000" } = {}) {
  const inst = new QRCodeStyling({
    ...QR_LOOK,
    type: "canvas",
    width: size,
    height: size,
    data: String(value),
    dotsOptions: { ...QR_LOOK.dotsOptions, color: dark },
    cornersSquareOptions: { ...QR_LOOK.cornersSquareOptions, color: dark },
    cornersDotOptions: { ...QR_LOOK.cornersDotOptions, color: dark },
  });
  return inst.getRawData("png");
}

const DEFAULT_CERT = {
  permitNo: "TQ5491374",
  title: "تصريح أجير – تعاقد أجير",
  workerName: "MUHAMMAD KASHIF KHAN ZAMAN",
  idNumber: "2562349304",
  profession: "عامل بناء",
  nationality: "باكستان",
  providerCompany: "شركة عبد الله بن حمود الحربي للتجارة",
  providerCr: "17-8463219",
  beneficiaryCompany: "شركه فال السعوديه",
  beneficiaryCr: "14-1945799",
  contractNote: "Providing services according to purchase orders 104101",
  startDate: "2026-10-29",
  endDate: "2027-01-28",
  workSites: "GGSC4981,4981 المتنبي، حي النور، النور 82844، السعودية",
};

const EMPTY = {
  permitId: FIXED_PERMIT_ID,
  permitNo: DEFAULT_CERT.permitNo,
  title: DEFAULT_CERT.title,
  workerName: DEFAULT_CERT.workerName,
  idNumber: DEFAULT_CERT.idNumber,
  profession: DEFAULT_CERT.profession,
  nationality: DEFAULT_CERT.nationality,
  birthDate: "",
  providerCompany: DEFAULT_CERT.providerCompany,
  providerCr: DEFAULT_CERT.providerCr,
  beneficiaryCompany: DEFAULT_CERT.beneficiaryCompany,
  beneficiaryCr: DEFAULT_CERT.beneficiaryCr,
  contractNote: DEFAULT_CERT.contractNote,
  startDate: DEFAULT_CERT.startDate,
  endDate: DEFAULT_CERT.endDate,
  workSites: DEFAULT_CERT.workSites,
};

const FIELDS = [
  ["permitNo", "رقم التصريح", "ltr"],
  ["workerName", "اسم العامل", "ltr"],
  ["idNumber", "رقم الهوية / الإقامة", "ltr"],
  ["profession", "المهنة", "rtl"],
  ["nationality", "الجنسية", "rtl"],
  ["providerCompany", "المنشأة المقدمة للخدمة", "rtl"],
  ["providerCr", "رقم المنشأة المقدمة للخدمة", "ltr"],
  ["beneficiaryCompany", "المنشأة المستفيدة من الخدمة", "rtl"],
  ["beneficiaryCr", "رقم منشأة المستفيد", "ltr"],
  ["contractNote", "نبذة عن التعاقد", "ltr"],
  ["startDate", "تاريخ بداية التصريح", "ltr"],
  ["endDate", "تاريخ نهاية التصريح", "ltr"],
  ["workSites", "مواقع العمل", "rtl"],
  ["birthDate", "تاريخ الميلاد", "ltr"],
];

const statusOf = (p) => {
  const n = new Date();
  if (p.startDate && n < new Date(p.startDate))
    return { k: "pending", ar: "لم يبدأ بعد" };
  if (p.endDate && n > new Date(p.endDate))
    return { k: "expired", ar: "منتهي" };
  return { k: "active", ar: "ساري / فعال" };
};

export default function App() {
  const [tab, setTab] = useState("new");
  const [form, setForm] = useState(EMPTY);
  const [record, setRecord] = useState(null);
  const [settings, setSettings] = useState({ publicBaseUrl: "" });
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ink, setInk] = useState("#000000");
  const [qrSize, setQrSize] = useState(108);
  const [dom, setDom] = useState("");
  const [layout, setLayout] = useState("auto"); // 'auto' | 'full' | 'compact'
  const initialLoadedRef = useRef(false);

  const flash = (m) => {
    setNote(m);
    setTimeout(() => setNote(""), 4500);
  };

  const loadSettings = useCallback(async () => {
    try {
      const s = await getSettings();
      setSettings(s);
      setDom(s.publicBaseUrl || "");
    } catch (e) {
      setErr("Settings: " + e.message);
    }
  }, []);

  const loadList = useCallback(async (term = "", hydrateLatest = false) => {
    try {
      const r = await listRecords(term);
      const list = r.items || [];
      setItems(list);

      if (hydrateLatest && list.length > 0) {
        const latest = [...list].sort((a, b) => {
          const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return tb - ta;
        })[0];

        setRecord(latest);
        setForm({
          ...EMPTY,
          ...latest,
          permitId: FIXED_PERMIT_ID,
        });
      }
      return list;
    } catch (e) {
      setErr("List: " + e.message);
      return [];
    }
  }, []);

  useEffect(() => {
    loadSettings();
    if (!initialLoadedRef.current) {
      initialLoadedRef.current = true;
      loadList("", true);
    }
  }, [loadSettings, loadList]);

  useEffect(() => {
    if (tab === "list") loadList(q, false);
  }, [tab, q, loadList]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const valOrDefault = (key) => {
    const raw = form[key];
    if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
      return raw;
    }
    return DEFAULT_CERT[key] ?? "—";
  };

  const hasPermitExtra = Boolean(
    String(valOrDefault("contractNote")).trim() ||
    String(valOrDefault("workSites")).trim(),
  );
  const compact = layout === "auto" ? !hasPermitExtra : layout === "compact";

  const activePermitId = String(form.permitId || "").trim() || FIXED_PERMIT_ID;

  const qrTarget = useMemo(() => {
    const base = settings.publicBaseUrl || API || window.location.origin;
    return `${base}/v/${encodeURIComponent(activePermitId)}`;
  }, [settings.publicBaseUrl, activePermitId]);

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const targetId = String(form.permitId || "").trim() || FIXED_PERMIT_ID;
      const payload = {
        ...form,
        permitId: targetId,
      };

      const existsAlready = items.some((it) => it.permitId === targetId);
      let res;

      if (existsAlready) {
        try {
          res = await updateRecord(targetId, payload);
        } catch {
          res = await saveRecord(payload);
        }
      } else {
        res = await saveRecord(payload);
      }

      const savedPermit = res?.permit || payload;
      setRecord(savedPermit);
      setForm({
        ...EMPTY,
        ...savedPermit,
        permitId: targetId,
      });

      await loadList(q, false);
      flash("نیا ڈیٹا محفوظ ہو گیا ✓ — QR اسکین کرنے پر نیا ڈیٹا نظر آئے گا");
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const downloadCertificatePdf = async (customName) => {
    const element = document.getElementById("sample-certificate-pdf");
    if (!element) {
      setErr("سرٹیفکیٹ عنصر نہیں ملا");
      return;
    }

    setBusy(true);
    setErr("");
    try {
      const fileTitle = (
        customName ||
        valOrDefault("workerName") ||
        valOrDefault("permitNo") ||
        "ajeer-permit"
      )
        .trim()
        .replace(/\s+/g, "_");

      const opt = {
        margin: [5, 5, 5, 5],
        filename: `${fileTitle}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          letterRendering: true,
          scrollY: 0,
        },
        jsPDF: {
          unit: "mm",
          format: "a4",
          orientation: "portrait",
        },
      };

      await html2pdf().set(opt).from(element).save();
      flash("PDF ڈاؤن لوڈ ہو گئی ✓");
    } catch (e) {
      setErr("PDF ڈاؤن لوڈ میں خرابی: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  const openRecord = async (id, autoDownload = false) => {
    setBusy(true);
    setErr("");
    try {
      const r = await getRecord(id);
      setRecord(r.permit);
      setForm({
        ...EMPTY,
        ...r.permit,
        permitId: r.permit?.permitId || FIXED_PERMIT_ID,
      });
      setTab("new");
      flash("ریکارڈ لوڈ ہو گیا: " + id);
      if (autoDownload) {
        setTimeout(
          () =>
            downloadCertificatePdf(
              r.permit.workerName || r.permit.permitNo || id,
            ),
          500,
        );
      }
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const downloadQr = async () => {
    try {
      const blob = await qrPngBlob(qrTarget, { size: 1024, dark: ink });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `qr-${activePermitId}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      flash("1024px PNG ڈاؤن لوڈ ✓");
    } catch (e) {
      setErr(e.message);
    }
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrTarget);
      flash("URL کاپی ہو گیا ✓");
    } catch {
      setErr("clipboard blocked");
    }
  };

  const applyDomain = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await setDomain(dom);
      setSettings({ publicBaseUrl: r.publicBaseUrl });
      flash(`ڈومین محفوظ ✓ — ${r.report?.updated ?? 0} QR دوبارہ بنے`);
      loadList(q, false);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  return (
    <div className="app" dir="rtl">
      <header className="top no-print">
        <div className="brand">
          <span className="mark" />
          <div>
            <h1 className="urdu">اجازت نامہ — MongoDB + QR + PDF</h1>
            <p className="ltr">
              Express · Mongoose · Sample Document · Internal Demo
            </p>
          </div>
        </div>
        <div className="pill">
          {record ? "محفوظ شدہ · " + (record.permitNo || activePermitId) : "فعال"}
        </div>
      </header>

      <nav className="tabs no-print">
        {[
          ["new", "نیا اندراج / فارم"],
          ["list", "ریکارڈز (MongoDB)"],
          ["domain", "ڈومین اور QR"],
        ].map(([k, l]) => (
          <button
            key={k}
            className={"tab" + (tab === k ? " tab--on" : "")}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </nav>

      {err && <div className="errbar urdu-text no-print">خرابی: {err}</div>}
      {note && <div className="notebar urdu-text no-print">{note}</div>}

      {tab === "new" && (
        <main className="grid">
          {/* Left Form Panel */}
          <section className="card no-print">
            <h2 className="urdu">فارم بھریں</h2>
            <p className="hint urdu-text">
              فارم میں تازہ ترین (Latest) ڈیٹا شو ہوتا ہے۔ تبدیلی کے بعد{" "}
              <b>محفوظ کریں + QR</b> دبانے سے اسی ID پر نیا ڈیٹا اپڈیٹ/محفوظ
              ہوگا۔
            </p>

            <div className="fields">
              <label className="fld">
                <span className="fld__lb urdu-text">
                  ID (خالی چھوڑیں تو خود بنے گا)
                </span>
                <div className="inkrow">
                  <input
                    value={form.permitId}
                    dir="ltr"
                    placeholder={FIXED_PERMIT_ID}
                    onChange={(e) => set("permitId", e.target.value.trim())}
                  />
                  <button
                    className="btn btn--ghost"
                    type="button"
                    onClick={() => set("permitId", FIXED_PERMIT_ID)}
                  >
                    خود
                  </button>
                </div>
              </label>

              <label className="fld">
                <span className="fld__lb urdu-text">عنوان التصريح</span>
                <input
                  value={form.title ?? ""}
                  dir="rtl"
                  onChange={(e) => set("title", e.target.value)}
                />
              </label>

              {FIELDS.map(([k, label, dir]) => (
                <label className="fld" key={k}>
                  <span className="fld__lb urdu-text">{label}</span>
                  <input
                    value={form[k] ?? ""}
                    dir={dir}
                    onChange={(e) => set(k, e.target.value)}
                  />
                </label>
              ))}

              <label className="fld">
                <span className="fld__lb urdu-text">QR کا سائز ({qrSize}px)</span>
                <div className="inkrow">
                  <input
                    type="range"
                    min="74"
                    max="150"
                    step="2"
                    value={qrSize}
                    onChange={(e) => setQrSize(Number(e.target.value))}
                  />
                  <button
                    className="btn btn--ghost"
                    type="button"
                    onClick={() => setQrSize(108)}
                  >
                    ڈیفالٹ
                  </button>
                </div>
              </label>

              <label className="fld">
                <span className="fld__lb urdu-text">QR کا رنگ</span>
                <div className="inkrow">
                  <input
                    className="inkpick"
                    type="color"
                    value={ink}
                    onChange={(e) => setInk(e.target.value)}
                  />
                  <input
                    value={ink}
                    dir="ltr"
                    onChange={(e) => setInk(e.target.value)}
                  />
                </div>
              </label>
            </div>

            <label className="fld">
              <span className="fld__lb urdu-text">
                ڈیٹا لے آؤٹ — خودکار / مکمل / مختصر
              </span>
              <div className="idrow">
                {[
                  ["auto", "خودکار"],
                  ["full", "مکمل"],
                  ["compact", "مختصر"],
                ].map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    className={"mini" + (layout === k ? " mini--pdf" : "")}
                    onClick={() => setLayout(k)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <span
                className="urdu-text"
                style={{ fontSize: 11, color: "#667085" }}
              >
                خودکار: اگر «نبذة عن التعاقد / مواقع العمل» میں ڈیٹا ہو تو مکمل،
                ورنہ مختصر۔
              </span>
            </label>

            <div className="acts">
              <button className="btn" onClick={save} disabled={busy}>
                {busy ? "محفوظ ہو رہا ہے..." : "محفوظ کریں + QR"}
              </button>
              <button
                className="btn btn--pdf"
                type="button"
                disabled={busy}
                onClick={() => downloadCertificatePdf()}
              >
                {busy ? "ڈاؤن لوڈ ہو رہا ہے..." : "PDF ڈاؤن لوڈ کریں"}
              </button>
              <button
                className="btn btn--ghost"
                onClick={downloadQr}
                disabled={!activePermitId}
              >
                QR PNG
              </button>
            </div>

            <div className="url-box-card">
              <span
                className="urdu-text"
                style={{ fontSize: 12, color: "#475467" }}
              >
                QR لنک:
              </span>
              <code
                className="ltr"
                style={{ fontSize: 11, wordBreak: "break-all" }}
              >
                {qrTarget}
              </code>
              <div className="idrow" style={{ marginTop: 6 }}>
                <button className="mini" type="button" onClick={copyUrl}>
                  URL کاپی
                </button>
                <a
                  className="mini"
                  href={qrTarget}
                  target="_blank"
                  rel="noreferrer"
                >
                  اسکین پیج کھولیں
                </a>
              </div>
            </div>
          </section>

          {/* Right Certificate Live Preview */}
          <section className="prevwrap">
            <div className="prevhd-row no-print">
              <span className="urdu-text">
                پری ویو — نمونہ دستاویز کا پری ویو
              </span>
              <button
                className="btn btn--pdf btn--sm"
                type="button"
                disabled={busy}
                onClick={() => downloadCertificatePdf()}
              >
                {busy ? "ڈاؤن لوڈ ہو رہا ہے..." : "ڈاؤن لوڈ PDF"}
              </button>
            </div>

            <article className="cert-sheet" id="sample-certificate-pdf">
              {/* Header Band: Single outer border, no vertical divider lines */}
              <div className="cert-top-header">
                <div className="cert-top__cell cert-top__cell--r">
                  <div className="cert-marks">
                    <img
                      src={hrsdStarImg}
                      alt="الشعار"
                      className="top-ajeer-logo"
                    />
                    <div className="ministry-text">
                      <span className="ministry-text-font">
                        الموارد البشرية
                      </span>
                      <span className="ministry-text-font">
                        والتنمية الاجتماعية
                      </span>
                    </div>
                    <img
                      src={ajeerLogoImg}
                      alt="أجير"
                      className="top-ajeer-text"
                    />
                  </div>
                </div>

                <div className="cert-top__cell cert-top__cell--c">
                  <h1 className="cert-main-title">
                    {valOrDefault("title")}
                  </h1>
                </div>

                <div className="cert-top__cell cert-top__cell--l">
                  <div className="cert-qr-block">
                    <StyledQr value={qrTarget} size={qrSize} dark={ink} />
                    <span className="cert-qr-no ltr-center">
                      {valOrDefault("permitNo")}
                    </span>
                    <span className="cert-qr-hint">امسح للتحقق</span>
                  </div>
                </div>
              </div>

              {/* Intro paragraph */}
              <p className="cert-intro">
                نشعركم أنه تم التعاقد من قبلنا كجهة مقدمة للخدمة مع الجهة
                المستفيدة من الخدمة حسب المعلومات المبينة أدناه، ولذلك تم تسجيل
                معلومات العقد لتكون بحوزة العامل لإثبات عدم مخالفته لنظام العمل
                ولتقديمها إلى من يهمه الأمر من الجهات المختصة عند طلبها للتحقق
                من صحة تواجده في مكان تقديم الخدمة
              </p>

              {/* Data Table */}
              <table className="cert-tbl">
                <colgroup>
                  <col />
                  <col />
                  <col />
                  <col />
                </colgroup>
                <tbody>
                  {/* 1. بيانات العامل */}
                  <tr>
                    <td className="cert-bar" colSpan={4}>
                      بيانات العامل
                    </td>
                  </tr>
                  <tr className="h-standard">
                    <td className="cert-lbl-cell">اسم العامل</td>
                    <td className="cert-val-cell ltr-right">
                      {valOrDefault("workerName")}
                    </td>
                    <td className="cert-lbl-cell">المهنة</td>
                    <td className="cert-val-cell">
                      {valOrDefault("profession")}
                    </td>
                  </tr>
                  <tr className="h-standard">
                    <td className="cert-lbl-cell">رقم الهوية / الإقامة</td>
                    <td className="cert-val-cell">
                      <span className="bidi-ltr">
                        {valOrDefault("idNumber")}
                      </span>
                    </td>
                    <td className="cert-lbl-cell">الجنسية</td>
                    <td className="cert-val-cell">
                      {valOrDefault("nationality")}
                    </td>
                  </tr>

                  {/* 2. بيانات مقدم الخدمة */}
                  <tr>
                    <td className="cert-bar" colSpan={4}>
                      بيانات مقدم الخدمة
                    </td>
                  </tr>
                  <tr className="h-tall">
                    <td className="cert-lbl-cell">المنشأة المقدمة للخدمة</td>
                    <td className="cert-val-cell">
                      {valOrDefault("providerCompany")}
                    </td>
                    <td className="cert-lbl-cell cert-lbl-center">
                      رقم المنشأة في وزارة الموارد البشرية و التنمية الإجتماعية
                    </td>
                    <td className="cert-val-cell">
                      <span className="bidi-ltr">
                        {valOrDefault("providerCr")}
                      </span>
                    </td>
                  </tr>

                  {/* 3. بيانات المستفيد من الخدمة */}
                  <tr>
                    <td className="cert-bar" colSpan={4}>
                      بيانات المستفيد من الخدمة
                    </td>
                  </tr>
                  <tr className="h-tall">
                    <td className="cert-lbl-cell">المنشأة المستفيدة من الخدمة</td>
                    <td className="cert-val-cell">
                      {valOrDefault("beneficiaryCompany")}
                    </td>
                    <td className="cert-lbl-cell cert-lbl-center">
                      رقم المنشأة في وزارة الموارد البشرية و التنمية الإجتماعية
                    </td>
                    <td className="cert-val-cell">
                      <span className="bidi-ltr">
                        {valOrDefault("beneficiaryCr")}
                      </span>
                    </td>
                  </tr>

                  {/* 4. بيانات التصريح */}
                  <tr>
                    <td className="cert-bar" colSpan={4}>
                      بيانات التصريح
                    </td>
                  </tr>
                  {!compact && (
                    <tr className="h-standard">
                      <td className="cert-lbl-cell">نبذة عن التعاقد</td>
                      <td className="cert-val-cell ltr-right" colSpan={3}>
                        {valOrDefault("contractNote")}
                      </td>
                    </tr>
                  )}
                  <tr className="h-standard">
                    <td className="cert-lbl-cell">تاريخ بداية التصريح</td>
                    <td className="cert-val-cell">
                      <span className="bidi-ltr">
                        {valOrDefault("startDate")}
                      </span>
                    </td>
                    <td className="cert-lbl-cell">تاريخ نهاية التصريح</td>
                    <td className="cert-val-cell">
                      <span className="bidi-ltr">
                        {valOrDefault("endDate")}
                      </span>
                    </td>
                  </tr>
                  {!compact && (
                    <tr className="h-standard">
                      <td className="cert-lbl-cell">مواقع العمل</td>
                      <td className="cert-val-cell" colSpan={3}>
                        {valOrDefault("workSites")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* 5. إقرارات */}
              <div className="cert-decl">
                <div className="cert-decl__title">إقرارات</div>
                <div className="cert-decl__sub">
                  أقر أنا المنشأة المقدمة للخدمة والموضحة بياناتي أعلاه وأتعهد
                  بـ:
                </div>
                <ul className="cert-decl__list">
                  <li>
                    إن العامل حامل هذا التصريح بحمله له يقر ويتعهد بأن البيانات
                    المدونة فيه صحيحة على مسؤوليته الشخصية، وأنه يعمل لدى
                    المنشأة ولحسابها، بموجب رخصة إقامة سارية المفعول. وأتحمل أي
                    تبعات قانونية أو غرامات تترتب على خلاف المذكور أعلاه.
                  </li>
                  <li>
                    الالتزام والتقيد بأنظمة العمل والعمال وأي أنظمة و لوائح
                    وقرارات أخرى ذات علاقة.
                  </li>
                  <li>
                    أن الموقع الإلكتروني الخاص بأجير أو القائمين عليه عبارة عن
                    وسيط إلكتروني ما بين الباحثين عن العمل وأصحاب الأعمال فقط
                    وبدون أي التزام قانوني أو غيره على القائمين على موقع أجير.
                  </li>
                  <li>أي تعديل أو كشط في هذا التصريح يجعله لاغياً.</li>
                </ul>
              </div>

              {/* Footer */}
              <div className="cert-footer">
                <div>
                  للتحقق من صحة هذا التصريح وسريان مفعوله بإمكانك زيارة موقع
                  أجير (https://ajeer.com.sa)
                </div>
                <div>
                  - خدمة معتمدة من وزارة الموارد البشرية والتنمية الإجتماعية *
                </div>
              </div>
            </article>
          </section>
        </main>
      )}

      {tab === "list" && (
        <main className="wide no-print">
          <div className="listbar">
            <input
              placeholder="رقم التصريح / نام / ID تلاش کریں"
              value={q}
              dir="rtl"
              onChange={(e) => setQ(e.target.value)}
              className="search"
            />
            <button
              className="btn btn--ghost"
              onClick={() => loadList(q, false)}
              disabled={busy}
            >
              ریفریش
            </button>
            <span className="count urdu-text">{items.length} ریکارڈ</span>
          </div>

          {items.length === 0 ? (
            <div className="empty urdu-text">
              کوئی ریکارڈ نہیں — پہلے فارم سے ایک محفوظ کریں۔
            </div>
          ) : (
            <div className="reclist">
              {items.map((it) => (
                <div className="rec" key={it.permitId}>
                  <img
                    className="rec__qr"
                    src={`${API}/qr/${encodeURIComponent(it.permitId)}.png`}
                    alt={"QR " + it.permitId}
                  />
                  <div className="rec__body">
                    <div className="rec__top">
                      <strong className="ltr">
                        {it.permitNo || it.permitId}
                      </strong>
                      <span className="badge">{statusOf(it).ar}</span>
                    </div>
                    <div className="rec__name ltr">{it.workerName || "—"}</div>
                    <div className="rec__meta ltr">
                      ID {it.idNumber || "—"} · {it.startDate || "—"} →{" "}
                      {it.endDate || "—"}
                    </div>
                    <div className="rec__url ltr">
                      {it.qr?.targetUrl ||
                        `${settings.publicBaseUrl}/v/${encodeURIComponent(it.permitId)}`}
                    </div>
                  </div>
                  <div className="rec__acts">
                    <button
                      className="mini"
                      onClick={() => openRecord(it.permitId, false)}
                    >
                      کھولیں
                    </button>
                    <button
                      className="mini mini--pdf"
                      onClick={() => openRecord(it.permitId, true)}
                    >
                      PDF
                    </button>
                    <a
                      className="mini"
                      href={`${API}/qr/${encodeURIComponent(it.permitId)}.png`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      QR
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {tab === "domain" && (
        <main className="wide no-print">
          <section className="card">
            <h2 className="urdu">ڈومین / QR بیس URL</h2>
            <p className="hint urdu-text">
              یہ وہی host ہے جو QR کے اندر لکھا جاتا ہے (
              <code className="ltr">BASE/v/&lt;id&gt;</code>)۔ یہ MongoDB کے{" "}
              <code className="ltr">UrlConfig</code> میں محفوظ رہتا ہے۔ بدلنے پر
              سارے QR نئے ڈومین کے ساتھ دوبارہ بنتے ہیں، id اور ڈیٹا وہی رہتا
              ہے۔
            </p>

            <div className="domrow">
              <label className="fld">
                <span className="fld__lb urdu-text">موجودہ بیس URL</span>
                <input value={settings.publicBaseUrl} dir="ltr" readOnly />
              </label>
              <label className="fld">
                <span className="fld__lb urdu-text">نیا بیس URL</span>
                <input
                  value={dom}
                  dir="ltr"
                  placeholder="https://api.nayadomain.com"
                  onChange={(e) => setDom(e.target.value)}
                />
              </label>
            </div>
            <div className="acts">
              <button
                className="btn"
                onClick={applyDomain}
                disabled={busy || !dom}
              >
                محفوظ + QR ری جنریٹ
              </button>
            </div>
            <p className="warnbox urdu-text">
              نوٹ: QR میں host لکھا ہوتا ہے، اس لیے جو QR پرنٹ ہو چکا ہے وہ
              پرانے host پر ہی جائے گا۔ پرانا ڈومین زندہ رکھیں اور{" "}
              <code className="ltr">/v/:id</code> کو نئے ڈومین پر redirect کر
              دیں، ورنہ هر تبدیلی پر QR دوبارہ پرنٹ کرنا پڑے گا۔
            </p>
          </section>
        </main>
      )}
    </div>
  );
}