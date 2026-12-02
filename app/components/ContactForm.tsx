"use client";

type Props = {
  /** Recipient from About admin contact details. */
  toEmail: string;
};

export default function ContactForm({ toEmail }: Props) {
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!toEmail.trim()) return;
        const form = e.currentTarget;
        const data = new FormData(form);
        const name = String(data.get("name") || "");
        const email = String(data.get("email") || "");
        const message = String(data.get("message") || "");
        const params = new URLSearchParams({
          view: "cm",
          fs: "1",
          tf: "1",
          to: toEmail.trim(),
          su: `Dremu's App — message from ${name || "visitor"}`,
          body: `From: ${name}\nReply-to: ${email}\n\n${message}`,
        });
        // Same-tab navigation avoids mailto handlers / popup blockers opening the OS mail app.
        window.location.assign(`https://mail.google.com/mail/?${params.toString()}`);
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Name</span>
        <input
          name="name"
          required
          className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Your email</span>
        <input
          name="email"
          type="email"
          required
          className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Message</span>
        <textarea
          name="message"
          required
          rows={5}
          className="p-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6] resize-y"
        />
      </label>
      <button
        type="submit"
        className="mt-2 w-fit px-8 h-12 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.2em] uppercase"
      >
        Send message
      </button>
    </form>
  );
}
