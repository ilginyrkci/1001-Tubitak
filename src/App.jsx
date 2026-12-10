import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Fingerprint,
  Info,
  PencilLine,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const OFFICIAL_URL =
  "https://tubitak.gov.tr/tr/destekler/akademik/ulusal-destek-programlari/1001-bilimsel-ve-teknolojik-arastirma-projelerini-destekleme-programi";

const NAV = [
  { path: "/", label: "Proje hazırlama", sub: "Başlık ve yazım komutu", icon: PencilLine },
  { path: "/degerlendir", label: "Danışman gözüyle değerlendir", sub: "Taslağa ikinci okuma", icon: Search },
  { path: "/doi", label: "DOI kontrol et", sub: "Künye doğrulama", icon: Fingerprint },
  { path: "/kaynaklar", label: "Resmî kaynaklar", sub: "Kurallar ve roller", icon: BookOpen },
];

function getPath() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  return NAV.some((item) => item.path === path) ? path : "/";
}

function navigate(path) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function formatDoi(value) {
  return value.trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

function projectPrompt(topic, title) {
  return `TÜBİTAK 1001 — İLK PROJE TASLAĞI

Araştırma konusu:
${topic.trim()}

Düzenlenebilir çalışma başlığı:
${title || "Konuya uygun, araştırma sorusunu yansıtan bir başlık öner"}

GÖREV
Bu konuyu, araştırma ekibinin doğrulayıp geliştireceği bir TÜBİTAK 1001 taslağına dönüştür.
Yalnızca formun ana sırasını izleyerek aşağıdaki başlıkları kullan:

Proje Başlığı
Yürütücü ve Kurum Bilgileri
ÖZET / SUMMARY
1. ÖZGÜN DEĞER
2. YÖNTEM
3. PROJE YÖNETİMİ
4. YAYGIN ETKİ
EK-1 KAYNAKLAR

Özet için Türkçe metin, İngilizce özet ve anahtar kelimeler öner.
Yöntemi araştırma sorusuna uygun seç ve tercihini kısa gerekçe ile yaz.
Yönetim bölümünde örnek iş paketleri, aylar, önem yüzdeleri ve riziko önlemleri sun;
36 ayı aşma, yüzdelerin toplamını 100 yap ve bunların doğrulanması gerektiğini belirt.
Yaygın etkiyi hedef kitle, kazanım, araç ve zamanlamayla açıklamaya çalış.

GÜVENİLİRLİK VE SINIRLAR
Bilinmeyen yürütücü, kurum, ekip, veri, örneklem, onay veya kaynak künyesini uydurma.
Eksik bilgileri [EKİP TAMAMLAYACAK: gerekli bilgi] biçiminde işaretle.
Kaynakları doğrulanmadan gerçek kaynak gibi gösterme; DOI ve künye bilgisi doğrulanmamışsa belirt.
2026 bütçe, süre, çağrı dönemi ve uygunluk koşullarını güncel TÜBİTAK belgelerinden kontrol et.
Bu metnin resmi başvuru veya hakem sonucu olmadığını açıkça belirt.`;
}

function reviewerPrompt(topic, title) {
  return `TÜBİTAK 1001 — DANIŞMAN GÖZÜYLE İKİNCİ OKUMA

Bu çalışma resmî hakem değerlendirmesi değildir. Kabul olasılığı veya puan üretme.

Konuyu ve varsa taslağı incele:
Konu: ${topic || "[Ekibe ait konu metni]"}
Başlık: ${title || "[Başlık önerilecek]"}

1. Taslağın en güçlü yönünü belirt.
2. En fazla üç somut düzeltme öner; her biri için bölüm, sorun ve uygulanabilir iyileştirmeyi yaz.
3. Araştırma sorusu ile amaç-yöntem uyumunu, özgün katkının literatür boşluğuyla açıklanmasını,
   iş paketleri-zaman çizelgesi-başarı ölçütleri-risk planı tutarlılığını ve yaygın etki planını kontrol et.
4. Belirsiz veya eksik bilgileri listele.
5. Kısa son kontrol listesi ver.

Kaynak künyeleri bağımsız doğrulanmadan kesin kaynak olarak gösterme.
2026 koşullarını güncel resmî çağrı belgesinden doğrulanması gerektiğini belirt.`;
}

function suggestTitle(topic) {
  const sentence = topic.trim().split(/[.!?\n]/)[0].trim();
  if (!sentence) return "";
  const title = sentence.charAt(0).toLocaleUpperCase("tr") + sentence.slice(1);
  return title.length > 150 ? `${title.slice(0, 147).trimEnd()}...` : title;
}

async function lookupDoi(doi) {
  const encoded = encodeURIComponent(doi);
  try {
    const response = await fetch(`https://api.crossref.org/works/${encoded}`, {
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const work = (await response.json()).message;
      const author = work.author?.map((person) => [person.given, person.family].filter(Boolean).join(" ")).join(", ");
      return {
        title: work.title?.[0] || "Başlık belirtilmemiş",
        authors: author || "Yazar bilgisi bulunamadı",
        year: work.issued?.["date-parts"]?.[0]?.[0] || "Yıl belirtilmemiş",
        container: work["container-title"]?.[0] || work.publisher || "Yayın bilgisi belirtilmemiş",
        type: work.type || "Tür belirtilmemiş",
        publisher: work.publisher || "",
        url: work.URL || `https://doi.org/${doi}`,
        source: "Crossref",
      };
    }
  } catch {
    // DataCite is queried below.
  }

  try {
    const response = await fetch(`https://api.datacite.org/dois/${encoded}`, {
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const attributes = (await response.json()).data.attributes;
      return {
        title: attributes.titles?.[0]?.title || "Başlık belirtilmemiş",
        authors: attributes.creators?.map((person) => person.name).join(", ") || "Yazar bilgisi bulunamadı",
        year: attributes.publicationYear || "Yıl belirtilmemiş",
        container: attributes.publisher || "Yayın bilgisi belirtilmemiş",
        type: attributes.types?.resourceTypeGeneral || "Tür belirtilmemiş",
        publisher: attributes.publisher || "",
        url: attributes.url || `https://doi.org/${doi}`,
        source: "DataCite",
      };
    }
  } catch {
    // The caller provides a connection error.
  }
  return null;
}

function App() {
  const [path, setPath] = useState(getPath);
  const [topic, setTopic] = useState(() => localStorage.getItem("topic") || "");
  const [title, setTitle] = useState(() => localStorage.getItem("title") || "");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const onPop = () => setPath(getPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    localStorage.setItem("topic", topic);
  }, [topic]);
  useEffect(() => {
    localStorage.setItem("title", title);
  }, [title]);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      setToast("Panoya kopyalandı.");
    } catch {
      setToast("Panoya kopyalanamadı.");
    }
  }

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const active = NAV.find((item) => item.path === path) || NAV[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-kicker">TÜBİTAK 1001</div>
          <div className="brand-title">Proje Çalışma Paneli</div>
          <div className="brand-subtitle">İstanbul Arel Üniversitesi</div>
        </div>
        <nav className="nav-list" aria-label="Ana menü">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                className={`nav-item ${path === item.path ? "nav-item-active" : ""}`}
                onClick={() => navigate(item.path)}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span><strong>{item.label}</strong><small>{item.sub}</small></span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-project">
          <div className="eyebrow">ÇALIŞMA KONUSU</div>
          <p>{topic || "Henüz konu girilmedi."}</p>
        </div>
        <div className="sidebar-note">
          Kamuya açık bir konu tanımı kullanın. Özgün fikrinizin yayımlanmamış ayrıntılarını, kişisel veya gizli verileri paylaşmayın.
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <span className="program-pill">2026 · Genel 1001</span>
          <a href={OFFICIAL_URL} target="_blank" rel="noreferrer">1001 program sayfası <ExternalLink size={13} /></a>
        </header>

        {path === "/" && (
          <ProjectPage
            topic={topic}
            setTopic={setTopic}
            title={title}
            setTitle={setTitle}
            onCopy={copy}
          />
        )}
        {path === "/degerlendir" && (
          <ReviewPage topic={topic} title={title} onCopy={copy} />
        )}
        {path === "/doi" && <DoiPage />}
        {path === "/kaynaklar" && <SourcesPage />}
      </main>
      {toast && (
        <div className="toast" role="status"><Check size={16} />{toast}<button onClick={() => setToast("")} aria-label="Kapat"><X size={14} /></button></div>
      )}
    </div>
  );
}

function ProjectPage({ topic, setTopic, title, setTitle, onCopy }) {
  const [generated, setGenerated] = useState(Boolean(topic));
  useEffect(() => setGenerated(Boolean(topic)), [topic]);
  const prompt = useMemo(() => projectPrompt(topic, title), [topic, title]);

  function create() {
    if (!topic.trim()) return;
    if (!title.trim()) setTitle(suggestTitle(topic));
    setGenerated(true);
  }

  return (
    <div className="page-content project-page">
      <div className="page-heading">
        <div className="eyebrow">ADIM 1 · KONU</div>
        <h1>Proje hazırlama</h1>
        <p>Konunuzu yazın; panel düzenlenebilir bir başlık, öncelikli alan değerlendirmesi ve tam yazım komutu hazırlar.</p>
      </div>

      <div className="project-layout">
        <section>
          <div className="topic-card">
            <label htmlFor="topic">Araştırma konunuz <span>(zorunlu)</span></label>
            <textarea
              id="topic"
              value={topic}
              onChange={(event) => { setTopic(event.target.value); setGenerated(false); }}
              placeholder="Neyi araştırmak, karşılaştırmak veya geliştirmek istiyorsunuz? Birkaç cümleyle yazın."
            />
            <p className="field-help"><Info size={15} /> Kamuya açık bir konu tanımı kullanın. Özgün fikrinizin yayımlanmamış ayrıntılarını, kişisel veya gizli verileri paylaşmayın.</p>
            <button className="button button-primary" disabled={!topic.trim()} onClick={create}>
              Başlık ve komut oluştur <ArrowRight size={16} />
            </button>
          </div>

          {title && (
            <div className="title-card">
              <label htmlFor="title">Düzenlenebilir proje başlığı</label>
              <input id="title" value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
          )}

          <ol className="steps">
            <li><b>1</b><div><strong>Konuyu yazın</strong><span>Bir cümle de yeterli. Fakülte, unvan veya bütçe sorulmaz.</span></div></li>
            <li><b>2</b><div><strong>Başlığı düzenleyin</strong><span>Panel araştırma nesnesini ve sorusunu koruyan bir taslak önerir.</span></div></li>
            <li><b>3</b><div><strong>Komutu kopyalayın</strong><span>Seçtiğiniz sohbet aracına kendiniz yapıştırırsınız; hiçbir içerik otomatik gönderilmez.</span></div></li>
          </ol>
        </section>

        <aside className="prompt-column">
          <div className="prompt-heading"><h2>Yazım komutu</h2><span>Ön izleme ve panodaki metin aynıdır.</span></div>
          <div className="prompt-preview">
            {generated ? (
              <pre>{prompt}</pre>
            ) : (
              <div className="prompt-empty">
                <FileText size={25} />
                <p>Komut burada, okunabilir biçimde görünecek.</p>
                <p>Oluşturulan komut tek başına yeni bir sohbete yapıştırılabilir ve 1001 formunun resmî sırasını izler:</p>
                <ul>
                  <li><b>01</b> Proje Başlığı · Yürütücü · Kurum</li>
                  <li><b>02</b> ÖZET / SUMMARY</li>
                  <li><b>03</b> 1. Özgün Değer</li>
                  <li><b>04</b> 2. Yöntem</li>
                  <li><b>05</b> 3. Proje Yönetimi</li>
                  <li><b>06</b> 4. Yaygın Etki</li>
                  <li><b>07</b> EK-1 Kaynaklar · DOI kuralları</li>
                </ul>
                <p><ShieldCheck size={14} /> Consensus ve DOI doğrulama kuralları komuta dahildir.</p>
              </div>
            )}
          </div>
          {generated && (
            <button className="button button-primary copy-button" onClick={() => onCopy(prompt)}><Copy size={16} /> Yazım komutunu kopyala</button>
          )}
        </aside>
      </div>
    </div>
  );
}

function ReviewPage({ topic, title, onCopy }) {
  const [draft, setDraft] = useState("");
  const prompt = useMemo(() => reviewerPrompt(topic, title) + (draft.trim() ? `\n\nEKLİ TASLAK:\n${draft.trim()}` : ""), [topic, title, draft]);

  return (
    <div className="page-content tool-page">
      <div className="page-heading">
        <div className="eyebrow">İKİNCİ OKUMA</div>
        <h1>Danışman gözüyle değerlendir</h1>
        <p>Taslağınıza yapılandırılmış bir ikinci okuma isteyin. Bu araç hakem puanı veya kabul olasılığı üretmez.</p>
      </div>
      <div className="tool-layout">
        <section className="tool-card">
          <h2>Paylaşılabilir taslak</h2>
          <label htmlFor="review-draft">Taslak metni <span>(isteğe bağlı)</span></label>
          <textarea id="review-draft" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Paylaşmakta sakınca görmediğiniz taslağı buraya yapıştırın." />
          <div className="check-card">
            <strong>Komut şunları ister</strong>
            <ul>
              <li>Taslağın en güçlü yönünü</li>
              <li>En fazla üç somut düzeltme önerisini</li>
              <li>İş paketi, zaman çizelgesi ve risk tutarlılığını</li>
              <li>Kaynakların doğrulanmadığına dair uyarıyı</li>
            </ul>
          </div>
        </section>
        <section className="tool-card prompt-result">
          <div className="result-heading"><h2>Değerlendirme komutu</h2><span>PAYLAŞILABİLİR KOMUT</span></div>
          <pre>{prompt}</pre>
          <div className="button-row">
            <button className="button button-primary" onClick={() => onCopy(prompt)}><Copy size={16} /> Değerlendirme komutunu kopyala</button>
            <button className="button button-secondary" onClick={() => window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer")}>ChatGPT'yi aç <ExternalLink size={14} /></button>
          </div>
        </section>
      </div>
    </div>
  );
}

function DoiPage() {
  const [doi, setDoi] = useState("");
  const [expectedTitle, setExpectedTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const cleanDoi = formatDoi(doi);
    setResult(null);
    setError("");
    if (!/^10\.\d{4,9}\/\S+$/i.test(cleanDoi)) {
      setError("Geçerli bir DOI girin (ör. 10.1038/s41586-020-2649-2).");
      return;
    }
    setLoading(true);
    try {
      const data = await lookupDoi(cleanDoi);
      setResult(data);
      if (!data) setError("Bu DOI Crossref veya DataCite kayıtlarında bulunamadı.");
    } catch {
      setError("DOI kaydı sorgulanamadı. İnternet bağlantınızı kontrol edin.");
    } finally {
      setLoading(false);
    }
  }

  function matches() {
    if (!expectedTitle.trim() || !result) return null;
    const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return normalize(expectedTitle) === normalize(result.title);
  }

  const match = matches();

  return (
    <div className="page-content tool-page">
      <div className="page-heading">
        <div className="eyebrow">BAĞIMSIZ ARAÇ</div>
        <h1>DOI kontrol et</h1>
        <p>Konu girmeden kullanılabilir. Kayıt Crossref, bulunamazsa DataCite üzerinden aranır.</p>
      </div>
      <div className="tool-layout doi-layout">
        <form className="tool-card doi-form" onSubmit={submit}>
          <label htmlFor="doi">DOI</label>
          <input id="doi" value={doi} onChange={(event) => setDoi(event.target.value)} placeholder="10.1136/bmj.n71 · doi:… · https://doi.org/…" />
          <label className="optional-label" htmlFor="expected">Yayın başlığı <span>(isteğe bağlı, karşılaştırma için)</span></label>
          <input id="expected" value={expectedTitle} onChange={(event) => setExpectedTitle(event.target.value)} placeholder="Atıf yaptığınız kaynaktaki başlık" />
          <p className="field-help">Karşılaştırma tarayıcınızda yapılır; büyük/küçük harf, aksan ve noktalama yok sayılır.</p>
          <button className="button button-primary doi-button" disabled={!doi.trim() || loading}>
            {loading ? "Sorgulanıyor…" : "DOI kaydını sorgula"} <Search size={15} />
          </button>
        </form>
        <section className="result-card">
          <h2>Sonuç</h2>
          <div className="doi-result">
            {!result && !error && (
              <div className="result-empty"><Fingerprint size={27} /><p>Bir DOI girin, kayıt burada görünsün.</p><span>Başlık, yazarlar, yıl, dergi veya yayınevi, eser türü ve kayıt kaynağı gösterilir. Servis yanıt vermezse künye tahmin edilmez.</span></div>
            )}
            {error && <div className="result-empty error"><X size={26} /><p>{error}</p></div>}
            {result && (
              <div className="doi-record">
                <span className="record-source"><ShieldCheck size={15} /> {result.source}</span>
                <h3>{result.title}</h3>
                {match !== null && <div className={`title-match ${match ? "match-ok" : "match-warning"}`}>{match ? "Başlıklar karşılaştırmada eşleşiyor." : "Başlıklar karşılaştırmada eşleşmiyor. Yayın başlığını kontrol edin."}</div>}
                <dl>
                  <div><dt>Yazarlar</dt><dd>{result.authors}</dd></div>
                  <div><dt>Yıl</dt><dd>{result.year}</dd></div>
                  <div><dt>Yayın / yayınevi</dt><dd>{result.container}</dd></div>
                  <div><dt>Eser türü</dt><dd>{result.type}</dd></div>
                  <div><dt>DOI</dt><dd>10. doi.org adresindeki kayıt</dd></div>
                </dl>
                <a href={result.url} target="_blank" rel="noreferrer" className="record-link">Kaydı yeni sekmede aç <ExternalLink size={13} /></a>
              </div>
            )}
          </div>
          <p className="doi-disclaimer">Kayıt bulunması yalnızca künyeyi doğrular. Makalenin atıf yaptığınız iddiayı desteklediğini göstermez ve kaynak EK-1’e otomatik eklenmez.</p>
        </section>
      </div>
    </div>
  );
}

function SourcesPage() {
  const sources = [
    ["1001 programı ve resmî uygunluk koşulları", "Güncel koşulları resmî sayfadan kontrol edin", true],
    ["1001 başvuru formu ve belgeler", "Başvuru öncesi en güncel formu indirin", true],
    ["EK-1 Kaynaklar ve EK-2 Bütçe", "Program sayfasındaki güncel şablonları kullanın", true],
    ["Proje Başvuru Sistemi (PBS)", "Başvuru işlemleri PBS üzerinden yürütülür", true],
    ["Crossref DOI kayıtları", "DOI künye sorgusu", false],
    ["DataCite DOI kayıtları", "Crossref'te bulunmayan DOI'ler için ikinci sorgu", false],
  ];

  return (
    <div className="page-content sources-page">
      <div className="sources-heading">
        <div className="eyebrow">KURAL KAYDI</div>
        <h1>Resmî kaynaklar</h1>
        <p>Başvuru koşulları değişebilir. En güncel belge ve kurallar için resmî TÜBİTAK kaynaklarını esas alın.</p>
      </div>
      <div className="source-card">
        {sources.map(([name, status, official]) => (
          <a key={name} href={official ? OFFICIAL_URL : name.startsWith("Crossref") ? "https://api.crossref.org/" : "https://api.datacite.org/"} target="_blank" rel="noreferrer" className="source-row">
            <span>{name}</span><small>{status}</small>
          </a>
        ))}
      </div>
    </div>
  );
}

export default App;
