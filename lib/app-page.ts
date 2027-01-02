import {
  LANDPLOT_CHANGELOG,
  LANDPLOT_INSTALLER_FILE,
  LANDPLOT_INSTALLER_SHA256,
  LANDPLOT_SYSTEM_REQUIREMENTS,
} from "./trust";
import { CONTACT_EMAIL, CONTACT_TELEGRAM, type AppPromoVideo } from "./apps";
import { mapperOnlineHref } from "./mapper-online";

export type AppPageSource = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  version: string;
  category: string;
  webAppUrl?: string;
  screenshots?: string[];
  gallery?: string[];
  features?: string[];
  notes?: string[];
  promoVideos?: AppPromoVideo[];
  inProgress?: boolean;
  page?: AppPageContent;
};

export type AppFeatureCard = {
  icon: string;
  title: string;
  body: string;
};

export type AppStep = {
  title: string;
  body: string;
};

export type AppPricePlan = {
  name: string;
  amount: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
  highlight: boolean;
};

export type AppFaqItem = {
  question: string;
  answer: string;
};

export type AppChangelogEntry = {
  version: string;
  date: string;
  notes: string[];
};

export type AppPageContent = {
  heroBadge: string;
  heroTitle: string;
  heroLead: string;
  heroNote: string;
  showFeatures: boolean;
  featuresTitle: string;
  featuresLead: string;
  featureCards: AppFeatureCard[];
  featureNote: string;
  showScreens: boolean;
  screensTitle: string;
  screensLead: string;
  shotCaptions: string[];
  showDemo: boolean;
  demoTitle: string;
  demoLead: string;
  demoHint: string;
  showSteps: boolean;
  stepsTitle: string;
  stepsLead: string;
  steps: AppStep[];
  showPricing: boolean;
  pricingTitle: string;
  pricingLead: string;
  plans: AppPricePlan[];
  paymentMethods: string[];
  showFaq: boolean;
  faqTitle: string;
  faqs: AppFaqItem[];
  showVideos: boolean;
  videosTitle: string;
  showNotes: boolean;
  notesTitle: string;
  showWindowsDetails: boolean;
  windowsTitle: string;
  windowsLead: string;
  systemRequirements: string[];
  installerFile: string;
  installerSha256: string;
  changelog: AppChangelogEntry[];
  showContact: boolean;
  contactTitle: string;
  contactLead: string;
};

const FEATURE_ICONS = [
  "mdi:map-marker-outline",
  "mdi:ruler-square",
  "mdi:folder-upload-outline",
  "mdi:note-text-outline",
  "mdi:file-pdf-box",
  "mdi:earth",
  "mdi:cellphone",
  "mdi:file-document-outline",
];

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean);
}

export function appPictures(app: Pick<AppPageSource, "gallery" | "screenshots">): string[] {
  return [...(app.gallery || []), ...(app.screenshots || [])].filter(
    (src, i, arr) => src && arr.indexOf(src) === i,
  );
}

function featureCardsFromApp(app: AppPageSource): AppFeatureCard[] {
  const features = app.features || [];
  if (app.id === "landplot-mapper") {
    return [
      {
        icon: "mdi:map-marker-outline",
        title: "Coordinates or drawing",
        body: "Type in corner coordinates or tap points directly on the map.",
      },
      {
        icon: "mdi:ruler-square",
        title: "Area and perimeter",
        body: "Instant area in m², hectares and more, plus perimeter and side lengths.",
      },
      {
        icon: "mdi:folder-upload-outline",
        title: "Import Excel, CSV, KML, KMZ",
        body: "Bring in points and boundaries from spreadsheets and Google Earth.",
      },
      {
        icon: "mdi:note-text-outline",
        title: "Notes and pictures",
        body: "Attach notes and photos to each plot so nothing gets lost.",
      },
      {
        icon: "mdi:file-pdf-box",
        title: "PDF map reports",
        body: "Generate a shareable report with the map, measurements and details.",
      },
      {
        icon: "mdi:earth",
        title: "Ethiopia coordinate systems",
        body: "Support for local coordinate systems commonly used in Ethiopia.",
      },
    ];
  }
  return features.map((feature, index) => ({
    icon: FEATURE_ICONS[index % FEATURE_ICONS.length],
    title: feature,
    body: "",
  }));
}

function defaultCaptions(app: AppPageSource): string[] {
  if (app.id === "landplot-mapper") {
    return [
      "Your saved plots",
      "Draw on the map",
      "Enter coordinates",
      "Import files",
      "Map report",
      "Saved plots",
      "Pictures on a plot",
    ];
  }
  return appPictures(app).map((_, index) => `Screenshot ${index + 1}`);
}

const LANDPLOT_MAPPER_WEB_URL =
  "https://landplot-mapper.pages.dev/apps/landplot-mapper/web/";

export const LANDPLOT_IPHONE_HOME_FAQ: AppFaqItem = {
  question: "How do I add LandPlot Mapper to my iPhone Home Screen?",
  answer: `LandPlot Mapper can sit on your iPhone Home Screen as a web app shortcut. You make that shortcut in Safari with Share, then Add to Home Screen. After that, the icon opens the mapper like an app.

1. On the iPhone, open Safari.
2. Open the LandPlot Mapper page on this site and tap Use online, or go straight to ${LANDPLOT_MAPPER_WEB_URL}.
3. Wait until the mapper has loaded.
4. Tap Share. On iPhone this is the square with an arrow pointing up. It usually sits in the Safari bar at the bottom of the screen. If you only see the address field, tap the bottom edge to show the toolbar. On some iOS versions, tap the three dots, then Share.
5. In the Share list, scroll down the grey action rows until you see Add to Home Screen. It has a plus icon.
6. Leave the name as LandPlot Mapper. If iOS shows Open as Web App, leave that switch on so the shortcut opens full screen.
7. Tap Add in the top-right corner.

The LandPlot Mapper icon then appears on the Home Screen. Tap it whenever you want to open the mapper.

If the page opened from Telegram, WhatsApp, Chrome, Instagram, or another in-app browser, copy the address, paste it into Safari, then follow the same Share steps. The Home Screen shortcut is made from Safari.

Saved plots stay in that iPhone browser. Open the same Home Screen shortcut each time so your plots stay together.

To remove the shortcut later, touch and hold the icon, then choose Remove App or Delete Bookmark.

The same steps work on iPad. On iPad, Share is often at the top of Safari.`,
};

function isLandplotIphoneFaq(question: string): boolean {
  return /iphone|home screen|add to home/i.test(question);
}

/** Keep the detailed iPhone Home Screen answer on the LandPlot Mapper page, even if saved FAQs are older. */
export function withLandplotIphoneFaq(appId: string, faqs: AppFaqItem[]): AppFaqItem[] {
  if (appId !== "landplot-mapper") return faqs;
  return [LANDPLOT_IPHONE_HOME_FAQ, ...faqs.filter((item) => !isLandplotIphoneFaq(item.question))];
}

export function defaultAppPage(app: AppPageSource): AppPageContent {
  const pictures = appPictures(app);
  const landplot = app.id === "landplot-mapper";
  const inProgress = app.inProgress || app.id === "building-boq";

  return {
    heroBadge: [app.category, app.version].filter(Boolean).join(" · "),
    heroTitle: app.name,
    heroLead: app.tagline || app.description,
    heroNote: landplot
      ? "Windows version needs a one-time phrase code to activate, then works fully offline."
      : inProgress
        ? "This listing is in progress. Tell us if you are waiting for it."
        : app.description,
    showFeatures: true,
    featuresTitle: landplot ? "Everything you need in the field" : "What this app does",
    featuresLead: landplot
      ? "A practical field notebook for land plots — fast to use, works offline, and built with Ethiopia in mind."
      : app.description,
    featureCards: featureCardsFromApp(app),
    featureNote: landplot
      ? "Good to know: LandPlot Mapper is a field notebook, not a survey-grade instrument. For legal boundaries, use a licensed surveyor."
      : (app.notes || [])[0] || "",
    showScreens: pictures.length > 0,
    screensTitle: "See it in action",
    screensLead: "Tap a screenshot to enlarge. Swipe or use arrow keys to browse.",
    shotCaptions: defaultCaptions(app),
    showDemo: landplot,
    demoTitle: "Try it: measure a plot",
    demoLead: "Click or tap on the grid to place corners. Each grid square is 10 m × 10 m.",
    demoHint: "Area uses the shoelace formula — the same idea the app uses, with real map projections.",
    showSteps: landplot,
    stepsTitle: "How to get a phrase code (Windows)",
    stepsLead: "The Windows app activates once with a phrase code. After that it works offline.",
    steps: landplot
      ? [
          {
            title: "Download and install",
            body: "Install LandPlot Mapper for Windows and open it. It shows an activation screen.",
          },
          {
            title: "Ask for a phrase code",
            body: `Message ${CONTACT_TELEGRAM} or ${CONTACT_EMAIL} to buy a one-PC license. The current price is confirmed when you order.`,
          },
          {
            title: "Send your receipt",
            body: "Send the payment receipt on Telegram or email so we can issue the phrase.",
          },
          {
            title: "Enter the phrase",
            body: "Use Windows PC on this page, enter the code, then activate the same phrase once in the app.",
          },
        ]
      : [],
    showPricing: landplot,
    pricingTitle: "Simple pricing",
    pricingLead: "Web and Android can be tried first. The Windows license price is confirmed when you order a phrase code.",
    plans: landplot
      ? [
          {
            name: "Web and Android",
            amount: "Free to try",
            features: ["Use LandPlot Mapper in the browser", "Android app on Google Play", "Draw, measure, and save plots"],
            ctaLabel: "Try on web",
            ctaHref: app.webAppUrl || mapperOnlineHref(),
            highlight: false,
          },
          {
            name: "Windows license",
            amount: "Price on request",
            features: [
              "One-PC phrase code",
              "Works offline after activation",
              "PDF reports and file import",
            ],
            ctaLabel: "Pay and send screenshot",
            ctaHref: "#pay",
            highlight: true,
          },
          {
            name: "Extra seats",
            amount: "Contact us",
            features: ["More than one PC", "Same Windows app", "Issued by the admin"],
            ctaLabel: "Contact us",
            ctaHref: "#contact",
            highlight: false,
          },
        ]
      : [],
    paymentMethods: landplot ? ["Telegram", "Email"] : [],
    showFaq: true,
    faqTitle: "Frequently asked questions",
    faqs: landplot
      ? [
          LANDPLOT_IPHONE_HOME_FAQ,
          {
            question: "Is it accurate enough for legal surveys?",
            answer:
              "No. It is a field notebook for planning and record-keeping. Accuracy depends on your GPS or coordinates. Use a licensed surveyor for legal boundaries.",
          },
          {
            question: "Does it work offline?",
            answer:
              "Yes. After the Windows app is activated with a phrase code, it works offline. Map tiles you have not viewed may need internet.",
          },
          {
            question: "Which coordinate systems are supported?",
            answer:
              "Standard latitude and longitude, plus coordinate systems commonly used in Ethiopia.",
          },
          {
            question: "Which files can I import?",
            answer: "Excel, CSV, KML and KMZ.",
          },
          {
            question: "How do I get a Windows phrase code?",
            answer: `You can request a one-month trial phrase on this page and download within 5 minutes. For a full license, pay by Telegram or email and send the receipt screenshot on this page. After we confirm payment we issue a phrase. If the license ends, request a new phrase in the installed app. That renewal phrase works only on the same PC. You do not need to download again.`,
          },
          {
            question: "Can I move my licence to a new PC?",
            answer:
              "A phrase is a one-computer license unless the admin issued extra seats. Copying the install to another computer needs another seat.",
          },
        ]
      : [
          {
            question: `What is ${app.name}?`,
            answer: app.description || app.tagline,
          },
          {
            question: "How do I get it?",
            answer: inProgress
              ? "This app is still in progress. Use the waiting prompt on this page if you want us to know."
              : "Use the download or store buttons on this page.",
          },
        ],
    showVideos: (app.promoVideos || []).length > 0,
    videosTitle: "Videos",
    showNotes: (app.notes || []).length > 0,
    notesTitle: "Notes",
    showWindowsDetails: landplot,
    windowsTitle: "Windows license",
    windowsLead: `The Windows installer needs a phrase code. Request a one-month trial on this page, or message ${CONTACT_TELEGRAM} or ${CONTACT_EMAIL} to buy a license.`,
    systemRequirements: landplot ? [...LANDPLOT_SYSTEM_REQUIREMENTS] : [],
    installerFile: landplot ? LANDPLOT_INSTALLER_FILE : "",
    installerSha256: landplot ? LANDPLOT_INSTALLER_SHA256 : "",
    changelog: landplot
      ? LANDPLOT_CHANGELOG.map((entry) => ({
          version: entry.version,
          date: entry.date,
          notes: [...entry.notes],
        }))
      : [],
    showContact: true,
    contactTitle: "Get in touch",
    contactLead: landplot
      ? "Questions, phrase codes or feedback — message us."
      : "Questions or feedback — message us.",
  };
}

function mapFeatureCards(raw: unknown, fallback: AppFeatureCard[]): AppFeatureCard[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const title = asString(row.title).trim();
      if (!title) return null;
      return {
        icon: asString(row.icon, "mdi:check-circle-outline").trim() || "mdi:check-circle-outline",
        title,
        body: asString(row.body).trim(),
      };
    })
    .filter((item): item is AppFeatureCard => !!item);
}

function mapSteps(raw: unknown, fallback: AppStep[]): AppStep[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const title = asString(row.title).trim();
      if (!title) return null;
      return { title, body: asString(row.body).trim() };
    })
    .filter((item): item is AppStep => !!item);
}

function mapPlans(raw: unknown, fallback: AppPricePlan[]): AppPricePlan[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const name = asString(row.name).trim();
      if (!name) return null;
      return {
        name,
        amount: asString(row.amount).trim(),
        features: asStringList(row.features),
        ctaLabel: asString(row.ctaLabel, "Open").trim() || "Open",
        ctaHref: asString(row.ctaHref, "#contact").trim() || "#contact",
        highlight: row.highlight === true,
      };
    })
    .filter((item): item is AppPricePlan => !!item);
}

function mapFaqs(raw: unknown, fallback: AppFaqItem[]): AppFaqItem[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const question = asString(row.question).trim();
      if (!question) return null;
      return { question, answer: asString(row.answer).trim() };
    })
    .filter((item): item is AppFaqItem => !!item);
}

function mapChangelog(raw: unknown, fallback: AppChangelogEntry[]): AppChangelogEntry[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const version = asString(row.version).trim();
      if (!version) return null;
      return {
        version,
        date: asString(row.date).trim(),
        notes: asStringList(row.notes),
      };
    })
    .filter((item): item is AppChangelogEntry => !!item);
}

export function mapAppPage(raw: unknown, app: AppPageSource): AppPageContent | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  return resolveAppPage({ ...app, page: raw as AppPageContent });
}

/** Saved admin copy wins; missing fields fall back to the default layout for that app. */
export function resolveAppPage(app: AppPageSource): AppPageContent {
  const base = defaultAppPage(app);
  const raw = app.page;
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<AppPageContent> & Record<string, unknown>;
  return {
    heroBadge: asString(data.heroBadge, base.heroBadge),
    heroTitle: asString(data.heroTitle, base.heroTitle) || base.heroTitle,
    heroLead: asString(data.heroLead, base.heroLead),
    heroNote: asString(data.heroNote, base.heroNote),
    showFeatures: asBool(data.showFeatures, base.showFeatures),
    featuresTitle: asString(data.featuresTitle, base.featuresTitle),
    featuresLead: asString(data.featuresLead, base.featuresLead),
    featureCards: mapFeatureCards(data.featureCards, base.featureCards),
    featureNote: asString(data.featureNote, base.featureNote),
    showScreens: asBool(data.showScreens, base.showScreens),
    screensTitle: asString(data.screensTitle, base.screensTitle),
    screensLead: asString(data.screensLead, base.screensLead),
    shotCaptions: Array.isArray(data.shotCaptions)
      ? data.shotCaptions.map((item) => String(item || ""))
      : base.shotCaptions,
    showDemo: asBool(data.showDemo, base.showDemo),
    demoTitle: asString(data.demoTitle, base.demoTitle),
    demoLead: asString(data.demoLead, base.demoLead),
    demoHint: asString(data.demoHint, base.demoHint),
    showSteps: asBool(data.showSteps, base.showSteps),
    stepsTitle: asString(data.stepsTitle, base.stepsTitle),
    stepsLead: asString(data.stepsLead, base.stepsLead),
    steps: mapSteps(data.steps, base.steps),
    showPricing: asBool(data.showPricing, base.showPricing),
    pricingTitle: asString(data.pricingTitle, base.pricingTitle),
    pricingLead: asString(data.pricingLead, base.pricingLead),
    plans: mapPlans(data.plans, base.plans),
    paymentMethods: Array.isArray(data.paymentMethods)
      ? asStringList(data.paymentMethods)
      : base.paymentMethods,
    showFaq: asBool(data.showFaq, base.showFaq),
    faqTitle: asString(data.faqTitle, base.faqTitle),
    faqs: withLandplotIphoneFaq(app.id, mapFaqs(data.faqs, base.faqs)),
    showVideos: asBool(data.showVideos, base.showVideos),
    videosTitle: asString(data.videosTitle, base.videosTitle),
    showNotes: asBool(data.showNotes, base.showNotes),
    notesTitle: asString(data.notesTitle, base.notesTitle),
    showWindowsDetails: asBool(data.showWindowsDetails, base.showWindowsDetails),
    windowsTitle: asString(data.windowsTitle, base.windowsTitle),
    windowsLead: asString(data.windowsLead, base.windowsLead),
    systemRequirements: Array.isArray(data.systemRequirements)
      ? asStringList(data.systemRequirements)
      : base.systemRequirements,
    installerFile: asString(data.installerFile, base.installerFile),
    installerSha256: asString(data.installerSha256, base.installerSha256),
    changelog: mapChangelog(data.changelog, base.changelog),
    showContact: asBool(data.showContact, base.showContact),
    contactTitle: asString(data.contactTitle, base.contactTitle),
    contactLead: asString(data.contactLead, base.contactLead),
  };
}

export function sanitizeAppPage(page: AppPageContent | undefined, app: AppPageSource): AppPageContent {
  const resolved = resolveAppPage({ ...app, page });
  return {
    ...resolved,
    heroBadge: resolved.heroBadge.trim(),
    heroTitle: resolved.heroTitle.trim() || app.name,
    heroLead: resolved.heroLead.trim(),
    heroNote: resolved.heroNote.trim(),
    featuresTitle: resolved.featuresTitle.trim(),
    featuresLead: resolved.featuresLead.trim(),
    featureCards: resolved.featureCards
      .map((card) => ({
        icon: card.icon.trim() || "mdi:check-circle-outline",
        title: card.title.trim(),
        body: card.body.trim(),
      }))
      .filter((card) => card.title),
    featureNote: resolved.featureNote.trim(),
    screensTitle: resolved.screensTitle.trim(),
    screensLead: resolved.screensLead.trim(),
    shotCaptions: resolved.shotCaptions.map((caption) => caption.trim()),
    demoTitle: resolved.demoTitle.trim(),
    demoLead: resolved.demoLead.trim(),
    demoHint: resolved.demoHint.trim(),
    stepsTitle: resolved.stepsTitle.trim(),
    stepsLead: resolved.stepsLead.trim(),
    steps: resolved.steps
      .map((step) => ({ title: step.title.trim(), body: step.body.trim() }))
      .filter((step) => step.title),
    pricingTitle: resolved.pricingTitle.trim(),
    pricingLead: resolved.pricingLead.trim(),
    plans: resolved.plans
      .map((plan) => ({
        ...plan,
        name: plan.name.trim(),
        amount: plan.amount.trim(),
        features: plan.features.map((item) => item.trim()).filter(Boolean),
        ctaLabel: plan.ctaLabel.trim() || "Open",
        ctaHref: plan.ctaHref.trim() || "#contact",
      }))
      .filter((plan) => plan.name),
    paymentMethods: resolved.paymentMethods.map((item) => item.trim()).filter(Boolean),
    faqTitle: resolved.faqTitle.trim(),
    faqs: resolved.faqs
      .map((item) => ({ question: item.question.trim(), answer: item.answer.trim() }))
      .filter((item) => item.question),
    videosTitle: resolved.videosTitle.trim() || "Videos",
    notesTitle: resolved.notesTitle.trim() || "Notes",
    windowsTitle: resolved.windowsTitle.trim(),
    windowsLead: resolved.windowsLead.trim(),
    systemRequirements: resolved.systemRequirements.map((item) => item.trim()).filter(Boolean),
    installerFile: resolved.installerFile.trim(),
    installerSha256: resolved.installerSha256.trim(),
    changelog: resolved.changelog
      .map((entry) => ({
        version: entry.version.trim(),
        date: entry.date.trim(),
        notes: entry.notes.map((note) => note.trim()).filter(Boolean),
      }))
      .filter((entry) => entry.version),
    contactTitle: resolved.contactTitle.trim(),
    contactLead: resolved.contactLead.trim(),
  };
}
