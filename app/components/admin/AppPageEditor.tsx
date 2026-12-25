"use client";

import { appPictures, resolveAppPage, type AppPageContent } from "@/lib/app-page";
import type { SiteApp } from "@/lib/catalog";

type Props = {
  app: SiteApp;
  onChange: (page: AppPageContent) => void;
};

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="opacity-70">{label}</span>
      {multiline ? (
        <textarea
          className="min-h-20 rounded-xl border px-3 py-2"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="h-10 rounded-xl border px-3"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export default function AppPageEditor({ app, onChange }: Props) {
  const page = resolveAppPage(app);
  const pictures = appPictures(app);

  function patch(partial: Partial<AppPageContent>) {
    onChange({ ...page, ...partial });
  }

  return (
    <div className="rounded-xl border border-[#152238]/15 bg-[#f7fafc] p-4 grid gap-5">
      <div>
        <p className="text-sm font-medium">App page layout</p>
        <p className="text-xs opacity-60">
          Edit, add, or remove every section on this app&apos;s public page. Save app when you are done.
        </p>
      </div>

      <div className="grid gap-3">
        <p className="text-sm font-medium">Hero</p>
        <Field label="Badge" value={page.heroBadge} onChange={(heroBadge) => patch({ heroBadge })} />
        <Field label="Title" value={page.heroTitle} onChange={(heroTitle) => patch({ heroTitle })} />
        <Field label="Lead" value={page.heroLead} onChange={(heroLead) => patch({ heroLead })} multiline />
        <Field label="Note under buttons" value={page.heroNote} onChange={(heroNote) => patch({ heroNote })} multiline />
      </div>

      <div className="grid gap-3">
        <Toggle label="Show features" checked={page.showFeatures} onChange={(showFeatures) => patch({ showFeatures })} />
        <Field label="Features title" value={page.featuresTitle} onChange={(featuresTitle) => patch({ featuresTitle })} />
        <Field label="Features lead" value={page.featuresLead} onChange={(featuresLead) => patch({ featuresLead })} multiline />
        {page.featureCards.map((card, index) => (
          <div key={`feature-${index}`} className="rounded-xl border bg-white p-3 grid gap-2">
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={card.icon}
                placeholder="Icon, e.g. mdi:map-marker-outline"
                onChange={(e) => {
                  const featureCards = [...page.featureCards];
                  featureCards[index] = { ...card, icon: e.target.value };
                  patch({ featureCards });
                }}
              />
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={card.title}
                placeholder="Feature title"
                onChange={(e) => {
                  const featureCards = [...page.featureCards];
                  featureCards[index] = { ...card, title: e.target.value };
                  patch({ featureCards });
                }}
              />
            </div>
            <textarea
              className="min-h-16 rounded-lg border px-2 py-1 text-sm"
              value={card.body}
              placeholder="Feature details"
              onChange={(e) => {
                const featureCards = [...page.featureCards];
                featureCards[index] = { ...card, body: e.target.value };
                patch({ featureCards });
              }}
            />
            <button
              type="button"
              className="text-sm text-red-700 underline justify-self-start"
              onClick={() => patch({ featureCards: page.featureCards.filter((_, i) => i !== index) })}
            >
              Remove feature
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm underline justify-self-start"
          onClick={() =>
            patch({
              featureCards: [
                ...page.featureCards,
                { icon: "mdi:check-circle-outline", title: "New feature", body: "" },
              ],
            })
          }
        >
          Add feature
        </button>
        <Field label="Feature note" value={page.featureNote} onChange={(featureNote) => patch({ featureNote })} multiline />
      </div>

      <div className="grid gap-3">
        <Toggle
          label="Show screenshots"
          checked={page.showScreens}
          onChange={(showScreens) => patch({ showScreens })}
        />
        <Field label="Screenshots title" value={page.screensTitle} onChange={(screensTitle) => patch({ screensTitle })} />
        <Field label="Screenshots lead" value={page.screensLead} onChange={(screensLead) => patch({ screensLead })} multiline />
        <p className="text-xs opacity-60">
          Add or remove the pictures themselves in Media below. Captions here follow that gallery order.
        </p>
        {pictures.map((src, index) => (
          <Field
            key={src}
            label={`Caption ${index + 1}`}
            value={page.shotCaptions[index] || ""}
            onChange={(caption) => {
              const shotCaptions = [...page.shotCaptions];
              shotCaptions[index] = caption;
              patch({ shotCaptions });
            }}
          />
        ))}
      </div>

      <div className="grid gap-3">
        <Toggle label="Show try-it demo" checked={page.showDemo} onChange={(showDemo) => patch({ showDemo })} />
        <Field label="Demo title" value={page.demoTitle} onChange={(demoTitle) => patch({ demoTitle })} />
        <Field label="Demo lead" value={page.demoLead} onChange={(demoLead) => patch({ demoLead })} multiline />
        <Field label="Demo hint" value={page.demoHint} onChange={(demoHint) => patch({ demoHint })} multiline />
      </div>

      <div className="grid gap-3">
        <Toggle label="Show steps" checked={page.showSteps} onChange={(showSteps) => patch({ showSteps })} />
        <Field label="Steps title" value={page.stepsTitle} onChange={(stepsTitle) => patch({ stepsTitle })} />
        <Field label="Steps lead" value={page.stepsLead} onChange={(stepsLead) => patch({ stepsLead })} multiline />
        {page.steps.map((step, index) => (
          <div key={`step-${index}`} className="rounded-xl border bg-white p-3 grid gap-2">
            <input
              className="h-9 rounded-lg border px-2 text-sm"
              value={step.title}
              placeholder="Step title"
              onChange={(e) => {
                const steps = [...page.steps];
                steps[index] = { ...step, title: e.target.value };
                patch({ steps });
              }}
            />
            <textarea
              className="min-h-16 rounded-lg border px-2 py-1 text-sm"
              value={step.body}
              placeholder="Step details"
              onChange={(e) => {
                const steps = [...page.steps];
                steps[index] = { ...step, body: e.target.value };
                patch({ steps });
              }}
            />
            <button
              type="button"
              className="text-sm text-red-700 underline justify-self-start"
              onClick={() => patch({ steps: page.steps.filter((_, i) => i !== index) })}
            >
              Remove step
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm underline justify-self-start"
          onClick={() => patch({ steps: [...page.steps, { title: "New step", body: "" }] })}
        >
          Add step
        </button>
      </div>

      <div className="grid gap-3">
        <Toggle label="Show pricing" checked={page.showPricing} onChange={(showPricing) => patch({ showPricing })} />
        <Field label="Pricing title" value={page.pricingTitle} onChange={(pricingTitle) => patch({ pricingTitle })} />
        <Field label="Pricing lead" value={page.pricingLead} onChange={(pricingLead) => patch({ pricingLead })} multiline />
        {page.plans.map((plan, index) => (
          <div key={`plan-${index}`} className="rounded-xl border bg-white p-3 grid gap-2">
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={plan.name}
                placeholder="Plan name"
                onChange={(e) => {
                  const plans = [...page.plans];
                  plans[index] = { ...plan, name: e.target.value };
                  patch({ plans });
                }}
              />
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={plan.amount}
                placeholder="Price"
                onChange={(e) => {
                  const plans = [...page.plans];
                  plans[index] = { ...plan, amount: e.target.value };
                  patch({ plans });
                }}
              />
            </div>
            <textarea
              className="min-h-16 rounded-lg border px-2 py-1 text-sm"
              value={plan.features.join("\n")}
              placeholder="Plan features — one per line"
              onChange={(e) => {
                const plans = [...page.plans];
                plans[index] = {
                  ...plan,
                  features: e.target.value.split("\n").map((line) => line.trim()).filter(Boolean),
                };
                patch({ plans });
              }}
            />
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={plan.ctaLabel}
                placeholder="Button label"
                onChange={(e) => {
                  const plans = [...page.plans];
                  plans[index] = { ...plan, ctaLabel: e.target.value };
                  patch({ plans });
                }}
              />
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={plan.ctaHref}
                placeholder="#contact or https://"
                onChange={(e) => {
                  const plans = [...page.plans];
                  plans[index] = { ...plan, ctaHref: e.target.value };
                  patch({ plans });
                }}
              />
            </div>
            <Toggle
              label="Highlight this plan"
              checked={plan.highlight}
              onChange={(highlight) => {
                const plans = [...page.plans];
                plans[index] = { ...plan, highlight };
                patch({ plans });
              }}
            />
            <button
              type="button"
              className="text-sm text-red-700 underline justify-self-start"
              onClick={() => patch({ plans: page.plans.filter((_, i) => i !== index) })}
            >
              Remove plan
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm underline justify-self-start"
          onClick={() =>
            patch({
              plans: [
                ...page.plans,
                {
                  name: "New plan",
                  amount: "",
                  features: [],
                  ctaLabel: "Contact us",
                  ctaHref: "#contact",
                  highlight: false,
                },
              ],
            })
          }
        >
          Add plan
        </button>
        <Field
          label="Payment methods — one per line"
          value={page.paymentMethods.join("\n")}
          onChange={(value) =>
            patch({
              paymentMethods: value.split("\n").map((line) => line.trim()).filter(Boolean),
            })
          }
          multiline
        />
      </div>

      <div className="grid gap-3">
        <Toggle label="Show FAQ" checked={page.showFaq} onChange={(showFaq) => patch({ showFaq })} />
        <Field label="FAQ title" value={page.faqTitle} onChange={(faqTitle) => patch({ faqTitle })} />
        {page.faqs.map((item, index) => (
          <div key={`faq-${index}`} className="rounded-xl border bg-white p-3 grid gap-2">
            <input
              className="h-9 rounded-lg border px-2 text-sm"
              value={item.question}
              placeholder="Question"
              onChange={(e) => {
                const faqs = [...page.faqs];
                faqs[index] = { ...item, question: e.target.value };
                patch({ faqs });
              }}
            />
            <textarea
              className="min-h-16 rounded-lg border px-2 py-1 text-sm"
              value={item.answer}
              placeholder="Answer"
              onChange={(e) => {
                const faqs = [...page.faqs];
                faqs[index] = { ...item, answer: e.target.value };
                patch({ faqs });
              }}
            />
            <button
              type="button"
              className="text-sm text-red-700 underline justify-self-start"
              onClick={() => patch({ faqs: page.faqs.filter((_, i) => i !== index) })}
            >
              Remove question
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm underline justify-self-start"
          onClick={() => patch({ faqs: [...page.faqs, { question: "New question", answer: "" }] })}
        >
          Add question
        </button>
      </div>

      <div className="grid gap-3">
        <Toggle label="Show videos" checked={page.showVideos} onChange={(showVideos) => patch({ showVideos })} />
        <Field label="Videos title" value={page.videosTitle} onChange={(videosTitle) => patch({ videosTitle })} />
        <p className="text-xs opacity-60">Add, edit, or remove videos in Media below.</p>
        <Toggle label="Show notes" checked={page.showNotes} onChange={(showNotes) => patch({ showNotes })} />
        <Field label="Notes title" value={page.notesTitle} onChange={(notesTitle) => patch({ notesTitle })} />
        <p className="text-xs opacity-60">Add, edit, or remove note paragraphs in the notes field above.</p>
      </div>

      <div className="grid gap-3">
        <Toggle
          label="Show Windows license details"
          checked={page.showWindowsDetails}
          onChange={(showWindowsDetails) => patch({ showWindowsDetails })}
        />
        <Field label="Windows section title" value={page.windowsTitle} onChange={(windowsTitle) => patch({ windowsTitle })} />
        <Field label="Windows section lead" value={page.windowsLead} onChange={(windowsLead) => patch({ windowsLead })} multiline />
        <Field
          label="System requirements — one per line"
          value={page.systemRequirements.join("\n")}
          onChange={(value) =>
            patch({
              systemRequirements: value.split("\n").map((line) => line.trim()).filter(Boolean),
            })
          }
          multiline
        />
        <Field label="Installer file name" value={page.installerFile} onChange={(installerFile) => patch({ installerFile })} />
        <Field label="SHA-256" value={page.installerSha256} onChange={(installerSha256) => patch({ installerSha256 })} />
        {page.changelog.map((entry, index) => (
          <div key={`change-${index}`} className="rounded-xl border bg-white p-3 grid gap-2">
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={entry.version}
                placeholder="Version"
                onChange={(e) => {
                  const changelog = [...page.changelog];
                  changelog[index] = { ...entry, version: e.target.value };
                  patch({ changelog });
                }}
              />
              <input
                className="h-9 rounded-lg border px-2 text-sm"
                value={entry.date}
                placeholder="Date"
                onChange={(e) => {
                  const changelog = [...page.changelog];
                  changelog[index] = { ...entry, date: e.target.value };
                  patch({ changelog });
                }}
              />
            </div>
            <textarea
              className="min-h-16 rounded-lg border px-2 py-1 text-sm"
              value={entry.notes.join("\n")}
              placeholder="Changelog notes — one per line"
              onChange={(e) => {
                const changelog = [...page.changelog];
                changelog[index] = {
                  ...entry,
                  notes: e.target.value.split("\n").map((line) => line.trim()).filter(Boolean),
                };
                patch({ changelog });
              }}
            />
            <button
              type="button"
              className="text-sm text-red-700 underline justify-self-start"
              onClick={() => patch({ changelog: page.changelog.filter((_, i) => i !== index) })}
            >
              Remove changelog entry
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm underline justify-self-start"
          onClick={() =>
            patch({
              changelog: [...page.changelog, { version: "1.0.0", date: "", notes: [] }],
            })
          }
        >
          Add changelog entry
        </button>
      </div>

      <div className="grid gap-3">
        <Toggle label="Show contact" checked={page.showContact} onChange={(showContact) => patch({ showContact })} />
        <Field label="Contact title" value={page.contactTitle} onChange={(contactTitle) => patch({ contactTitle })} />
        <Field label="Contact lead" value={page.contactLead} onChange={(contactLead) => patch({ contactLead })} multiline />
      </div>
    </div>
  );
}
