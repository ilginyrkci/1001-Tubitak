import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  Fingerprint,
  Info,
  LoaderCircle,
  Menu,
  PencilLine,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";

const STORAGE_KEY = "tubitak-1001-project-draft-v1";

const EMPTY_DRAFT = {
  topic: "",
  title: "",
  institution: "",
  executiveSummary: "",
  originalValue: "",
  method: "",
  management: "",
  impact: "",
  references: "",
};

const NAV_ITEMS = [
  { id: "project", title: "Proje hazırlama", subtitle: "Başlık ve proje taslağı", icon: PencilLine },
  { id: "review", title: "Danışman gözüyle değerlendir", subtitle: "Taslağa ikinci okuma", icon: Search },
  { id: "doi", title: "DOI kontrol et", subtitle: "Künye doğrulama", icon: Fingerprint },
  { id: "sources", title: "Resmî kaynaklar", subtitle: "Kurallar ve roller", icon: BookOpen },
];

const FIELDS = [
  { id: "executiveSummary", label: "ÖZET / SUMMARY", placeholder: "Araştırmanın amacı, yaklaşımı ve beklenen çıktısını kısaca açıklayın.", rows: 4, required: true },
  { id: "originalValue", label: "1. ÖZGÜN DEĞER", placeholder: "Araştırma sorusu, literatürdeki boşluk ve projenin özgün katkısı.", rows: 5, required: true },
  { id: "method", label: "2. YÖNTEM", placeholder: "Yöntem, araştırma tasarımı, ölçümler ve analiz yaklaşımı.", rows: 5, required: true },
  { id: "management", label: "3. PROJE YÖNETİMİ", placeholder: "İş paketleri, görevler, zamanlama, başarı ölçütleri ve risk planı.", rows: 5, required: true },
  { id: "impact", label: "4. YAYGIN ETKİ", placeholder: "Hedef kitle, beklenen kazanımlar, yayılım kanalları ve zamanlama.", rows: 4, required: true },
  { id: "references", label: "EK-1 KAYNAKLAR", placeholder: "Kaynakları DOI veya kalıcı bağlantılarıyla ekleyin; künye doğruluğunu ayrıca kontrol edin.", rows: 4, required: true },
];

const OFFICIAL_URL =
  "https://tubitak.gov.tr/tr/destekler/akademik/ulusal-destek-programlari/1001-bilimsel-ve-teknolojik-arastirma-projelerini-destekleme-programi";

const SOURCE_ROWS = [
  {
    name: "1001 programı ve resmî uygunluk koşulları",
    url: OFFICIAL_URL,
    status: "Güncel koşulları resmî sayfadan kontrol edin",
    kind: "official",
  },
  {
    name: "1001 Başvuru Formu ve başvuru belgeleri",
    url: OFFICIAL_URL,
    status: "Başvuru öncesi en güncel formu indirin",
    kind: "official",
  },
  {
    name: "EK-1 Kaynaklar ve EK-2 Bütçe gerekçesi",
    url: OFFICIAL_URL,
    status: "Program sayfasındaki güncel şablonları kullanın",
    kind: "official",
  },
  {
    name: "Proje Başvuru Sistemi (PBS)",
    url: "https://ardeb-pbs.tubitak.gov.tr/",
    status: "Başvuru işlemleri PBS üzerinden yürütülür",
    kind: "official",
  },
  {
    name: "Crossref DOI kayıtları",
    url: "https://api.crossref.org/",
    status: "DOI künye sorgusu",
    kind: "service",
  },
  {
    name: "DataCite DOI kayıtları",
    url: "https://api.datacite.org/",
    status: "Crossref'te bulunmayan DOI'ler için ikinci sorgu",
    kind: "service",
  },
];

function readSavedDraft() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { draft: EMPTY_DRAFT, error: "" };
    const parsed = JSON.parse(saved);
    return { draft: { ...EMPTY_DRAFT, ...parsed }, error: "" };
  } catch {
    return { draft: EMPTY_DRAFT, error: "Kayıtlı taslak okunamadı. Yeni değişiklikler kaydedilmeye çalışılacak." };
  }
}

function draftSections(draft) {
  return [
    ["Proje başlığı", draft.title],
    ["Yürütücü kurum", draft.institution],
    ["Araştırma konusu", draft.topic],
    ...FIELDS.map((field) => [field.label, draft[field.id]]),
  ];
}

function buildDraftText(draft) {
  const sections = draftSections(draft).filter(([, value]) => value?.trim());
  return [
    "TÜBİTAK 1001 — PROJE TASLAĞI",
    "",
    ...sections.flatMap(([label, value]) => [`${label}`, value.trim(), ""]),
  ].join("\n");
}

function buildReviewerPrompt(draft) {
  const text = buildDraftText(draft);
  return `TÜBİTAK 1001 — DANIŞMAN GÖZÜYLE İKİNCİ OKUMA

Bu çalışma resmî hakem değerlendirmesi değildir. Kabul olasılığı, puan veya resmî karar üretme. Aşağıdaki proje taslağını yalnızca geliştirme önerisi sunmak amacıyla incele.

Önce taslağın en güçlü yönünü belirt. Ardından önem sırasına göre en fazla üç somut düzeltme öner; her biri için ilgili bölümü, sorunu ve uygulanabilir örnek bir iyileştirmeyi yaz. Araştırma sorusu ile amaç-yöntem uyumunu, özgün katkının literatür boşluğuyla açıklanmasını, iş paketleri-zaman çizelgesi-başarı ölçütleri-risk planı tutarlılığını, bütçe ile iş paketleri uyumunu (bütçe bilgisi yoksa bunu belirt) ve yaygın etki planının hedef kitle/kanal/zaman içermesini kontrol et. Görsel referansında 2026 Genel 1001 için 36 ay ve 3.000.000 TL bilgileri yer alıyor; bunları güncel/resmî koşul kabul etme ve taslakta süre/bütçe değerlendirmesi yaparken ilgili çağrı belgesinden doğrulanması gerektiğini belirt. Kaynakların doğruluğunu yalnızca künye bilgisiyle teyit edemeyeceğini açıkça söyle; DOI'leri bağımsız olarak doğrulanmış varsayma.

Yanıt biçimi:
1. Güçlü yön
2. Öncelikli düzeltmeler (en fazla 3; bölüm, gerekçe, somut öneri)
3. Belirsiz veya eksik bilgiler
4. Son kontrol listesi

Taslak:
${text}`;
}

function buildWritingPrompt(draft) {
  return `TÜBİTAK 1001 — PROJE TASLAĞI YAZIM KOMUTU

Kamuya açık araştırma konumu kullanarak, aşağıdaki bölümler için düzenlenebilir bir ilk taslak hazırla: Özet / Summary, 1. Özgün Değer, 2. Yöntem, 3. Proje Yönetimi, 4. Yaygın Etki ve EK-1 Kaynaklar.

Araştırma konusu: ${draft.topic.trim()}
${draft.title.trim() ? `Çalışma başlığı: ${draft.title.trim()}` : "Önce konuya uygun, kısa ve açıklayıcı bir çalışma başlığı öner."}
${draft.institution.trim() ? `Yürütücü kurum: ${draft.institution.trim()}` : ""}

Kurallar: Kullanıcının vermediği ekip, veri, ön sonuç, bütçe, kurum onayı veya kaynak künyesini uydurma. Eksik bilgileri [BİLGİ GEREKLİ] olarak işaretle. Atıfları doğrulanmış gibi gösterme; yalnızca kullanıcının verdiği kaynakları kullan ve DOI doğrulamasını ayrıca öner. Süre, bütçe ve uygunluk koşullarını güncel resmî TÜBİTAK çağrı belgeleri kontrol edilmeden kesin kabul etme. Bu içerik bir çalışma taslağıdır; resmî başvuru veya hakem sonucu değildir.`;
}

function getCompletedCount(draft) {
  return [draft.topic, draft.title, ...FIELDS.map((field) => draft[field.id])].filter((value) => value.trim()).length;
}

function formatDoiInput(value) {
  return value.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
}

async function lookupDoi(doi) {
  const encoded = encodeURIComponent(doi);
  const providers = [
    {
      name: "Crossref",
      url: `https://api.crossref.org/works/${encoded}`,
      map: (data) => {
        const work = data.message;
        const issued = work.issued?.["date-parts"]?.[0]?.join("-");
        return {
          title: work.title?.[0] || "Başlık belirtilmemiş",
          authors: work.author?.map((author) => [author.given, author.family].filter(Boolean).join(" ")).join(", ") || "Yazar bilgisi bulunamadı",
          year: issued || work.created?.["date-parts"]?.[0]?.[0] || "Yıl belirtilmemiş",
          container: work["container-title"]?.[0] || "Yayın bilgisi belirtilmemiş",
          publisher: work.publisher || "",
          url: work.URL || `https://doi.org/${doi}`,
          source: "Crossref",
        };
      },
    },
    {
      name: "DataCite",
      url: `https://api.datacite.org/dois/${encoded}`,
      map: (data) => {
        const attributes = data.data.attributes;
        return {
          title: attributes.titles?.[0]?.title || "Başlık belirtilmemiş",
          authors: attributes.creators?.map((creator) => creator.name).join(", ") || "Yazar bilgisi bulunamadı",
          year: attributes.publicationYear || "Yıl belirtilmemiş",
          container: attributes.publisher || "Yayın bilgisi belirtilmemiş",
          publisher: attributes.publisher || "",
          url: attributes.url || `https://doi.org/${doi}`,
          source: "DataCite",
        };
      },
    },
  ];

  const failures = [];
  for (const provider of providers) {
    try {
      const response = await fetch(provider.url, { headers: { Accept: "application/json" } });
      if (response.status === 404) continue;
      if (!response.ok) {
        failures.push(`${provider.name}: HTTP ${response.status}`);
        continue;
      }
      const data = await response.json();
      return provider.map(data);
    } catch (error) {
      failures.push(`${provider.name}: ${error.message || "bağlantı hatası"}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`DOI kaydı kesin olarak doğrulanamadı; en az bir servis yanıt vermedi. İnternet bağlantınızı kontrol edip tekrar deneyin. (${failures.join("; ")})`);
  }
  return null;
}

function makeDocument(draft) {
  const paragraphs = [
    new Paragraph({
      text: "TÜBİTAK 1001 — PROJE TASLAĞI",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
    }),
  ];

  draftSections(draft).forEach(([label, value]) => {
    if (!value?.trim()) return;
    paragraphs.push(new Paragraph({ text: label, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 80 } }));
    value.trim().split(/\n+/).forEach((line) => {
      if (line.trim()) paragraphs.push(new Paragraph({ children: [new TextRun(line.trim())], spacing: { after: 100 } }));
    });
  });

  paragraphs.push(
    new Paragraph({
      children: [new TextRun({ text: "Bu belge çalışma taslağıdır; resmî başvuru formu değildir.", italics: true, color: "657287" })],
      spacing: { before: 360 },
    }),
  );
  return new Document({
    creator: "1001 Proje Çalışma Paneli",
    title: draft.title || "TÜBİTAK 1001 Proje Taslağı",
    description: "Kullanıcının tarayıcısında oluşturulan proje taslağı",
    sections: [{ properties: {}, children: paragraphs }],
  });
}

function App() {
  const [initial] = useState(readSavedDraft);
  const [draft, setDraft] = useState(initial.draft);
  const [activePage, setActivePage] = useState("project");
  const [storageMessage, setStorageMessage] = useState(initial.error || "Taslak bu tarayıcıda saklanır");
  const [toast, setToast] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [doiInput, setDoiInput] = useState("");
  const [expectedTitle, setExpectedTitle] = useState("");
  const [doiResult, setDoiResult] = useState(null);
  const [doiError, setDoiError] = useState("");
  const [doiLoading, setDoiLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [reviewDraftText, setReviewDraftText] = useState("");

  const completedCount = getCompletedCount(draft);
  const canExport = completedCount === 8;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
        setStorageMessage("Değişiklikler bu tarayıcıya kaydedildi");
      } catch {
        setStorageMessage("Tarayıcı depolama alanına kaydedilemedi");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function updateDraft(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setToast(`${label} panoya kopyalandı.`);
    } catch {
      setToast("Panoya kopyalanamadı. Tarayıcı izinlerini kontrol edin.");
    }
  }

  async function exportWord() {
    setExportError("");
    try {
      const blob = await Packer.toBlob(makeDocument(draft));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${(draft.title || "1001-proje-taslagi").replace(/[<>:"/\\|?*]+/g, "-").slice(0, 80)}.docx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("Word belgesi indirildi.");
    } catch (error) {
      setExportError(`Word belgesi oluşturulamadı: ${error.message}`);
    }
  }

  function printPdf() {
    setExportError("");
    window.print();
  }

  async function checkDoi(event) {
    event.preventDefault();
    const doi = formatDoiInput(doiInput);
    setDoiError("");
    setDoiResult(null);
    if (!/^10\.\d{4,9}\/\S+$/i.test(doi)) {
      setDoiError("Geçerli bir DOI girin (ör. 10.1038/s41586-020-2649-2).");
      return;
    }
    setDoiLoading(true);
    try {
      const result = await lookupDoi(doi);
      if (!result) {
        setDoiError("Bu DOI Crossref veya DataCite kayıtlarında bulunamadı. DOI yazımını ve kayıt kaynağını kontrol edin.");
      } else {
        setDoiResult(result);
      }
    } catch (error) {
      setDoiError(error.message);
    } finally {
      setDoiLoading(false);
    }
  }

  function navigate(id) {
    setActivePage(id);
    setMobileNavOpen(false);
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];
  const ActiveIcon = activeNav.icon;

  return (
    <div className="app-shell min-h-screen">
      {mobileNavOpen && <button className="mobile-backdrop" aria-label="Menüyü kapat" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-kicker">TÜBİTAK 1001</div>
          <div className="brand-title">Proje Çalışma<br />Paneli</div>
          <div className="brand-subtitle">{draft.institution || "Kişisel çalışma alanı"}</div>
        </div>
        <nav className="nav-list" aria-label="Ana menü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} className={`nav-item ${activePage === item.id ? "nav-item-active" : ""}`} onClick={() => navigate(item.id)}>
                <Icon size={19} strokeWidth={1.8} />
                <span><strong>{item.title}</strong><small>{item.subtitle}</small></span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-project">
          <div className="eyebrow">ÇALIŞMA KONUSU</div>
          <p>{draft.topic || "Henüz konu girilmedi."}</p>
        </div>
        <div className="sidebar-note">
          Bu panel bir taslak hazırlama aracıdır; resmî başvuru sistemi değildir. Başvuru öncesi TÜBİTAK belgelerini kontrol edin.
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" aria-label="Menüyü aç" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
            <span className="program-pill">2026 · Genel 1001</span>
            <span className="topbar-caption">Taslak hazırlama aracı — resmî başvuru sistemi değildir.</span>
          </div>
          <div className="topbar-right">
            <span className="save-state"><span className="save-dot" />{storageMessage}</span>
            <a href={OFFICIAL_URL} target="_blank" rel="noreferrer">1001 program sayfası <ExternalLink size={13} /></a>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div className="page-title-group">
              <div className="eyebrow">{activePage === "project" ? "ADIM 1 · TASLAK" : activePage === "review" ? "İKİNCİ OKUMA" : activePage === "doi" ? "BAĞIMSIZ ARAÇ" : "KURAL KAYDI"}</div>
              <h1>{activePage === "project" ? "Proje hazırlama" : activeNav.title}</h1>
              <p>{activePage === "project" ? "Proje fikrinizi bölümlere ayırın; taslağınız bu cihazda saklanır ve istediğiniz zaman dışa aktarılır." : activePage === "review" ? "Taslağınıza yapılandırılmış bir ikinci okuma isteyin. Bu araç hakem puanı veya kabul olasılığı üretmez." : activePage === "doi" ? "Bir DOI girin; künye Crossref'te aranır, bulunamazsa DataCite üzerinden sorgulanır." : "Başvuru koşulları değişebilir. En güncel belge ve kurallar için resmî TÜBİTAK kaynaklarını esas alın."}</p>
            </div>
            {activePage === "project" && (
              <div className="progress-card">
                <span className="progress-number">{completedCount}<small>/8</small></span>
                <div className="progress-copy"><strong>Temel alanlar</strong><span>Belge dışa aktarma için tamamlayın</span></div>
                <div className="progress-track"><span style={{ width: `${completedCount * 12.5}%` }} /></div>
              </div>
            )}
          </div>

          {activePage === "project" && (
            <ProjectPage
              draft={draft}
              updateDraft={updateDraft}
              canExport={canExport}
              onCopy={() => copyText(buildDraftText(draft), "Proje taslağı")}
              onWritingPrompt={() => copyText(buildWritingPrompt(draft), "Yazım komutu")}
              onWord={exportWord}
              onPdf={printPdf}
              exportError={exportError}
            />
          )}
          {activePage === "review" && (
            <ReviewPage draft={draft} reviewDraftText={reviewDraftText} setReviewDraftText={setReviewDraftText} onCopy={(text) => copyText(text, "Değerlendirme komutu")} />
          )}
          {activePage === "doi" && (
            <DoiPage
              doiInput={doiInput}
              setDoiInput={setDoiInput}
              expectedTitle={expectedTitle}
              setExpectedTitle={setExpectedTitle}
              result={doiResult}
              error={doiError}
              loading={doiLoading}
              onSubmit={checkDoi}
            />
          )}
          {activePage === "sources" && <SourcesPage />}
        </div>
      </main>

      <PrintDocument draft={draft} />
      {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}<button aria-label="Bildirimi kapat" onClick={() => setToast("")}><X size={15} /></button></div>}
    </div>
  );
}

function ProjectPage({ draft, updateDraft, canExport, onCopy, onWritingPrompt, onWord, onPdf, exportError }) {
  return (
    <div className="project-layout">
      <section className="form-column">
        <div className="card section-card">
          <div className="section-title-row">
            <div><span className="step-index">01</span><h2>Proje bilgileri</h2></div>
            <span className="autosave-label"><Check size={14} /> Otomatik kaydedilir</span>
          </div>
          <label className="field-label" htmlFor="topic">Araştırma konunuz <span className="required">(zorunlu)</span></label>
          <textarea id="topic" className="input textarea topic-input" value={draft.topic} onChange={(event) => updateDraft("topic", event.target.value)} placeholder="Neyi araştırmak, karşılaştırmak veya geliştirmek istiyorsunuz? Birkaç cümleyle yazın." rows={4} />
          <p className="field-help"><Info size={15} /> Kamuya açık bir konu tanımı kullanın. Kişisel veya gizli veri paylaşmayın.</p>
          <div className="writing-prompt-row">
            <span><strong>Yapay zekâ ile taslağa başla</strong><small>Komut yalnızca panoya kopyalanır; dış servise otomatik gönderilmez.</small></span>
            <button className="button button-secondary" disabled={!draft.topic.trim()} onClick={onWritingPrompt}><Sparkles size={16} /> Yazım komutu oluştur</button>
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="title">Proje başlığı <span className="required">(zorunlu)</span></label>
              <input id="title" className="input" value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} placeholder="Projenizin çalışma başlığı" />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="institution">Yürütücü kurum <span className="optional">(isteğe bağlı)</span></label>
              <input id="institution" className="input" value={draft.institution} onChange={(event) => updateDraft("institution", event.target.value)} placeholder="Üniversite veya araştırma kurumu" />
            </div>
          </div>
        </div>

        <div className="section-heading-inline">
          <div><div className="eyebrow">PROJE FORMU</div><h2>Başvuru bölümleri</h2></div>
          <span className="section-count">02 — 07</span>
        </div>
        <div className="field-stack">
          {FIELDS.map((field, index) => (
            <div className="card section-card content-field" key={field.id}>
              <div className="field-heading">
                <span className="field-number">{String(index + 2).padStart(2, "0")}</span>
                <label className="field-label" htmlFor={field.id}>{field.label} {field.required && <span className="required">(zorunlu)</span>}</label>
              </div>
              <textarea id={field.id} className="input textarea" rows={field.rows} value={draft[field.id]} onChange={(event) => updateDraft(field.id, event.target.value)} placeholder={field.placeholder} />
              {field.id === "references" && <p className="field-help reference-help"><Info size={15} /> Bir DOI kaydını kontrol etmek için “DOI kontrol et” bölümünü kullanın. Doğrulama atfın iddianızı desteklediğini göstermez.</p>}
            </div>
          ))}
        </div>
        <div className="export-bar">
          <div className="export-copy"><ShieldCheck size={19} /><span><strong>{canExport ? "Taslak dışa aktarmaya hazır" : "Tüm proje aşamalarını tamamlayın"}</strong><small>Konu, başlık ve altı proje bölümü doldurulunca Word ve PDF seçenekleri açılır.</small></span></div>
          <div className="export-actions">
            <button className="button button-secondary" disabled={!canExport} onClick={onWord}><FileText size={17} /> Word indir</button>
            <button className="button button-primary" disabled={!canExport} onClick={onPdf}><ArrowDownToLine size={17} /> PDF olarak yazdır</button>
          </div>
        </div>
        {!canExport && <p className="export-hint">Tamamlanması gereken alan: {[["Konu", draft.topic], ["Başlık", draft.title], ...FIELDS.map((field) => [field.label, draft[field.id]])].filter(([, value]) => !value.trim()).map(([label]) => label).join(" · ")}</p>}
        {exportError && <p className="error-message" role="alert">{exportError}</p>}
      </section>

      <aside className="preview-column">
        <div className="preview-sticky">
          <div className="preview-header"><div><div className="eyebrow">CANLI ÖN İZLEME</div><h2>Proje taslağı</h2></div><span className="live-dot">GÜNCEL</span></div>
          <div className="preview-paper">
            {draft.title || draft.topic ? (
              <>
                <span className="paper-label">TÜBİTAK 1001 · ÇALIŞMA TASLAĞI</span>
                <h3>{draft.title || "Proje başlığı burada görünür"}</h3>
                {draft.institution && <p className="paper-institution">{draft.institution}</p>}
                {FIELDS.map((field) => draft[field.id] && <div className="paper-section" key={field.id}><h4>{field.label}</h4><p>{draft[field.id]}</p></div>)}
              </>
            ) : (
              <div className="preview-empty">
                <FileCheck2 size={27} />
                <h3>Taslağınız burada şekillenecek.</h3>
                <p>Önce araştırma konunuzu yazın; başvuru bölümlerini doldurdukça bu alan güncellenir.</p>
                <div className="outline-list">
                  {["Proje başlığı · yürütücü kurum", "ÖZET / SUMMARY", "1. Özgün Değer", "2. Yöntem", "3. Proje Yönetimi", "4. Yaygın Etki", "EK-1 Kaynaklar"].map((item, index) => <span key={item}><small>{String(index + 1).padStart(2, "0")}</small>{item}</span>)}
                </div>
              </div>
            )}
          </div>
          <div className="preview-actions">
            <button className="button button-primary button-wide" onClick={onCopy}><Copy size={16} /> Taslağı kopyala</button>
            <div className="preview-disclaimer"><Info size={14} /> Kaynak künyeleri ayrıca doğrulanmalıdır. Panel resmî başvuru formunun yerine geçmez.</div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function ReviewPage({ draft, reviewDraftText, setReviewDraftText, onCopy }) {
  const [destination, setDestination] = useState("same");
  const hasDraft = Boolean(draft.topic.trim() || draft.title.trim());
  const activePrompt = destination === "new"
    ? buildReviewerPromptWithDraft(reviewDraftText)
    : buildReviewerPromptWithoutDraft(draft);
  return (
    <div className="tool-layout">
      <section className="tool-controls">
        <div className="card section-card">
          <h2>Komut nerede kullanılacak?</h2>
          <div className="choice-grid">
            <button className={`choice-card ${destination === "same" ? "choice-active" : ""}`} onClick={() => setDestination("same")}><Copy size={17} /><strong>Aynı sohbet</strong><span>Model mevcut proje taslağınıza başvurur.</span></button>
            <button className={`choice-card ${destination === "new" ? "choice-active" : ""}`} onClick={() => setDestination("new")}><FileText size={17} /><strong>Yeni sohbette</strong><span>Paylaşılabilir taslağınızı komuta ekleyin.</span></button>
          </div>
          {destination === "new" && (
            <div className="shared-draft-field">
              <label className="field-label" htmlFor="review-draft">Taslak metni <span className="optional">(isteğe bağlı)</span></label>
              <textarea
                id="review-draft"
                className="input textarea"
                rows={11}
                value={reviewDraftText}
                onChange={(event) => setReviewDraftText(event.target.value)}
                placeholder="Paylaşmakta sakınca görmediğiniz taslağı buraya yapıştırın. Boş bırakırsanız model sizden metni ister."
              />
              <p className="field-help">{reviewDraftText.trim() ? "Taslak metni komuta eklenecek. Kişisel veya gizli bilgileri paylaşmayın." : "Taslak eklenmedi; komut modelden metni istemesini söyler."}</p>
            </div>
          )}
          <div className="review-checklist">
            <strong>Komut şunları ister</strong>
            <ul>
              <li>Taslağın en güçlü yönünü</li>
              <li>Öncelikli en fazla üç somut düzeltme önerisini</li>
              <li>İş paketi, zaman çizelgesi ve risk planı tutarlılığını</li>
              <li>Kaynakların doğrulanmadığına dair açık uyarıyı</li>
            </ul>
          </div>
          {!hasDraft && <div className="notice-box"><Info size={16} /> Henüz proje taslağı yok. Önce “Proje hazırlama” bölümünde konu ve metin ekleyin.</div>}
        </div>
      </section>
      <section className="tool-result">
        <div className="preview-header"><div><span className="eyebrow">DANIŞMAN KOMUTU</span><h2>Değerlendirme komutu</h2></div><span className="read-only-label">{destination === "new" ? "PAYLAŞILABİLİR KOMUT" : "SON TASLAĞA BAŞVURUR"}</span></div>
        <div className="prompt-box">
          <div className="prompt-toolbar"><span>PAYLAŞILABİLİR ÖN İZLEME</span><span>{activePrompt.trim().split(/\s+/).length} kelime</span></div>
          <pre>{activePrompt}</pre>
        </div>
        <div className="button-row">
          <button className="button button-primary" onClick={() => onCopy(activePrompt)}><Copy size={17} /> Değerlendirme komutunu kopyala</button>
          <button className="button button-secondary" onClick={() => window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer")}>ChatGPT'yi aç <ExternalLink size={14} /></button>
        </div>
        <p className="field-help">Komutu kopyalayıp seçtiğiniz yapay zekâ aracındaki sohbete kendiniz yapıştırın. Taslağınız otomatik gönderilmez.</p>
      </section>
    </div>
  );
}

function buildReviewerPromptWithDraft(text) {
  const base = buildReviewerPrompt(EMPTY_DRAFT);
  const draftStart = base.indexOf("\nTaslak:\n");
  const instructions = base.slice(0, draftStart);
  const sharedDraft = text.trim() || "Bu yeni sohbette henüz taslak paylaşılmadı. Önce kullanıcıdan paylaşmakta sakınca görmediği proje taslağını iste; taslak varmış gibi değerlendirme yapma.";
  return `${instructions}\nTaslak:\n${sharedDraft}`;
}

function buildReviewerPromptWithoutDraft(draft) {
  const base = buildReviewerPrompt(draft);
  const draftStart = base.indexOf("\nTaslak:\n");
  return `${base.slice(0, draftStart)}\nTaslak: Bu sohbetteki son proje taslağına başvur. Taslak yoksa önce paylaşılabilir proje taslağını iste; taslak varmış gibi değerlendirme yapma.`;
}

function DoiPage({ doiInput, setDoiInput, expectedTitle, setExpectedTitle, result, error, loading, onSubmit }) {
  const titleMatches = result && expectedTitle.trim()
    ? normalizeTitle(result.title) === normalizeTitle(expectedTitle)
    : null;
  return (
    <div className="tool-layout doi-layout">
      <section className="tool-controls">
        <form className="card section-card doi-form" onSubmit={onSubmit}>
          <label className="field-label" htmlFor="doi">DOI</label>
          <input id="doi" className="input doi-input" value={doiInput} onChange={(event) => setDoiInput(event.target.value)} placeholder="10.1136/bmj.n71 · doi:… · https://doi.org/…" autoComplete="off" />
          <label className="field-label optional-label" htmlFor="expectedTitle">Atıf yaptığınız başlık <span className="optional">(isteğe bağlı, karşılaştırma için)</span></label>
          <input id="expectedTitle" className="input" value={expectedTitle} onChange={(event) => setExpectedTitle(event.target.value)} placeholder="Kaynakçanızdaki başlık" />
          <p className="field-help">Karşılaştırma küçük/büyük harf, aksan ve noktalama farklarını yok sayar; içerik benzerliğini değerlendirmez.</p>
          <button className="button button-primary doi-submit" type="submit" disabled={loading}>
            {loading ? <><LoaderCircle className="spin" size={17} /> DOI sorgulanıyor</> : <>DOI kaydını sorgula <ArrowRight size={17} /></>}
          </button>
          <div className="notice-box"><Info size={16} /> Kayıt bulunması yalnızca künye bilgisini doğrular; kaynağın araştırma iddianızı desteklediğini göstermez ve EK-1'e otomatik ekleme yapmaz.</div>
        </form>
      </section>
      <section className="tool-result">
        <div className="preview-header"><div><span className="eyebrow">DOI KÜNYE SORGUSU</span><h2>Sonuç</h2></div>{result && <span className="live-dot">KAYIT BULUNDU</span>}</div>
        <div className={`doi-result ${result ? "doi-result-filled" : ""}`}>
          {error ? <div className="result-message result-error"><Info size={23} /><h3>Sorgu tamamlanamadı</h3><p>{error}</p></div>
            : result ? (
              <div className="doi-record">
                <div className="record-source"><Fingerprint size={19} /> Kayıt kaynağı: {result.source}</div>
                <h3>{result.title}</h3>
                {titleMatches !== null && <div className={`title-match ${titleMatches ? "match-ok" : "match-warning"}`}><Info size={15} />{titleMatches ? "Girilen başlık kayıtla eşleşiyor." : "Girilen başlık kayıt başlığıyla eşleşmiyor; atfı kontrol edin."}</div>}
                <dl>
                  <div><dt>Yazarlar</dt><dd>{result.authors}</dd></div>
                  <div><dt>Yıl</dt><dd>{result.year}</dd></div>
                  <div><dt>Yayın / yayıncı</dt><dd>{result.container}</dd></div>
                  {result.publisher && result.publisher !== result.container && <div><dt>Yayıncı</dt><dd>{result.publisher}</dd></div>}
                </dl>
                <a className="record-link" href={result.url} target="_blank" rel="noreferrer">DOI kaydını aç <ExternalLink size={14} /></a>
              </div>
            ) : (
              <div className="result-message"><Fingerprint size={27} /><h3>Bir DOI girin, kayıt burada görünsün.</h3><p>Başlık, yazarlar, yıl ve yayın bilgisi gösterilir. Crossref'te bulunmazsa DataCite aranır; servis yanıt vermezse künye tahmin edilmez.</p></div>
            )}
        </div>
      </section>
    </div>
  );
}

function normalizeTitle(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function SourcesPage() {
  return (
    <div className="sources-page">
      <div className="source-summary">
        <div className="eyebrow">PROGRAM BİLGİSİ</div>
        <h2>Resmî kaynaklar esas alınmalıdır</h2>
        <p>Bu paneldeki bağlantılar bilgiye erişim içindir. Başvuru dönemi, uygunluk, bütçe, süre ve formlar için TÜBİTAK'ın güncel ilanını ve PBS duyurularını kontrol edin.</p>
      </div>
      <div className="program-facts">
        <div><span>REFERANS DÖNEMİ</span><strong>2026 · Genel 1001</strong></div>
        <div><span>GÖRSELDE BELİRTİLEN SÜRE</span><strong>En fazla 36 ay</strong></div>
        <div><span>GÖRSELDE BELİRTİLEN ÜST SINIR</span><strong>3.000.000 TL</strong></div>
        <div><span>REFERANS BİLGİ TARİHİ</span><strong>26.11.2026</strong></div>
      </div>
      <p className="facts-disclaimer"><Info size={14} /> Bu rakamlar paylaştığınız ekran görüntüsünden alınmıştır; güncel çağrı koşullarını TÜBİTAK'ın resmî sayfasından doğrulayın.</p>
      <div className="sources-grid">
        <section className="source-table-card">
          <div className="table-heading"><span>KAYNAK</span><span>BAĞLANTI / NOT</span></div>
          {SOURCE_ROWS.map((row) => (
            <a className="source-row" href={row.url} target="_blank" rel="noreferrer" key={row.name}>
              <span className="source-name">{row.name}<ExternalLink size={13} /></span>
              <span className={`source-status ${row.kind === "service" ? "source-service" : ""}`}>{row.status}</span>
            </a>
          ))}
        </section>
        <aside className="roles-column">
          <h2>Roller ve uygunluk</h2>
          <div className="role-card"><span className="role-icon"><PencilLine size={16} /></span><strong>Proje yürütücüsü</strong><p>Yürütücü ve ekip üyelerinin koşulları başvuru dönemindeki resmî çağrı metninden doğrulanmalıdır.</p></div>
          <div className="role-card"><span className="role-icon"><BookOpen size={16} /></span><strong>Bursiyer</strong><p>Bursiyer şartları, eğitim düzeyi ve burs limitleri güncel program belgelerinde tanımlanır.</p></div>
          <div className="source-warning"><ShieldCheck size={17} /><p>Bu panel kişiyi uygun veya uygunsuz ilan etmez. Kesin koşullar için resmî çağrı ve belgeleri esas alın.</p></div>
          <a className="button button-primary official-button" href={OFFICIAL_URL} target="_blank" rel="noreferrer">1001 program sayfası <ExternalLink size={14} /></a>
        </aside>
      </div>
      <div className="source-footer"><Info size={14} /> Program bilgisi zamanla değişebilir. Bu araç resmî TÜBİTAK ürünü değildir.</div>
    </div>
  );
}

function PrintDocument({ draft }) {
  return (
    <article id="print-document" className="print-document">
      <div className="print-kicker">TÜBİTAK 1001 · ÇALIŞMA TASLAĞI</div>
      <h1>{draft.title || "Proje başlığı"}</h1>
      {draft.institution && <p className="print-institution">{draft.institution}</p>}
      {draft.topic && <section><h2>ARAŞTIRMA KONUSU</h2>{draft.topic.split(/\n+/).filter(Boolean).map((line, index) => <p key={`topic-${index}`}>{line}</p>)}</section>}
      {FIELDS.map((field) => (
        <section key={field.id}>
          <h2>{field.label}</h2>
          {draft[field.id] ? draft[field.id].split(/\n+/).filter(Boolean).map((line, index) => <p key={`${field.id}-${index}`}>{line}</p>) : <p className="print-empty">Henüz doldurulmadı.</p>}
        </section>
      ))}
      <footer>Bu belge çalışma taslağıdır; resmî başvuru formu değildir.</footer>
    </article>
  );
}

export default App;
