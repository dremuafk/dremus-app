"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { defaultAbout, loadAboutContent, telegramProfileUrl } from "@/lib/about";
import { SITE_URL } from "@/lib/site";
import { useLang } from "./LanguageProvider";

function Footer() {
  const { tx } = useLang();
  const [email, setEmail] = useState(defaultAbout.email);
  const [phone, setPhone] = useState(defaultAbout.phone);
  const [telegram, setTelegram] = useState(defaultAbout.telegram);

  useEffect(() => {
    let cancelled = false;
    loadAboutContent().then((about) => {
      if (cancelled) return;
      setEmail(about.email || defaultAbout.email);
      setPhone(about.phone || defaultAbout.phone);
      setTelegram(about.telegram || "");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const telegramUrl = telegramProfileUrl(telegram);

  return (
    <div className="pt-[120px] pb-[20px] bg-[#0f1a2a]">
      <div className="flex items-center justify-center">
        <span className="font-black tracking-[0.4em] uppercase text-[#f4f7fb] lg:text-[2vw] text-[22px]">
          Dremu&apos;s App
        </span>
      </div>

      <div className="w-full pt-[80px] lg:px-[80px] px-[30px] max-w-full">
        <div className="flex lg:flex-row flex-col pt-[20px] border-t border-t-[#2f4563] flex-wrap">
          <div className="lg:w-[50%] w-full pt-[54px] pb-[80px] lg:border-r border-r-[#2f4563]">
            <div className="lg:max-w-[35vw] max-w-full">
              <p className="text-[#a8b6c8] lg:text-[0.75vw] text-[11.5px] lg:leading-[1.5vw] leading-[15.2px] tracking-[.2em] text-left uppercase">
                Windows, Google Play, and web/online tools — apps by Murtessa Afework.
              </p>

              <div className="mt-[35px] flex flex-col gap-[20px] text-[#a8b6c8] lg:text-[0.75vw] text-[11.5px] leading-[1.5vw] tracking-[.06em] text-left normal-case">
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="flex items-center justify-start gap-2.5 hover:text-white transition-colors duration-300"
                  >
                    <Icon icon="entypo:email" className="lg:w-[1.3vw] w-[20px] lg:h-[1.3vw] h-[20px]" />
                    <p className="normal-case">{email}</p>
                  </a>
                ) : null}
                {phone ? (
                  <a
                    href={`tel:${phone.replace(/\s/g, "")}`}
                    className="flex items-center justify-start gap-2.5 hover:text-white transition-colors duration-300"
                  >
                    <Icon icon="solar:phone-outline" className="lg:w-[1.3vw] w-[20px] lg:h-[1.3vw] h-[20px]" />
                    <p>{phone}</p>
                  </a>
                ) : null}
                {telegram && telegramUrl ? (
                  <a
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-start gap-2.5 hover:text-white transition-colors duration-300"
                  >
                    <Icon icon="mdi:telegram" className="lg:w-[1.3vw] w-[20px] lg:h-[1.3vw] h-[20px]" />
                    <p className="normal-case">{telegram}</p>
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <div className="lg:w-[50%] w-full pt-[54px] pb-[54px]">
            <div className="flex lg:justify-end">
              <div className="lg:w-[70%] w-full flex lg:flex-row flex-col justify-between gap-10">
                <div>
                  <div className="text-[#a8b6c8] lg:text-[0.7vw] text-[11px] font-normal leading-[1vw] tracking-[.08em] text-left uppercase">
                    Explore
                  </div>
                  <ul className="flex mt-[20px] flex-col">
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/about/">
                        About
                      </Link>
                    </li>
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/apps/">
                        Apps
                      </Link>
                    </li>
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/guides/">
                        Guides
                      </Link>
                    </li>
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/contact/">
                        Contact
                      </Link>
                    </li>
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/privacy/">
                        {tx("privacy")}
                      </Link>
                    </li>
                    <li className="mt-[10px]">
                      <Link className="lg:text-[0.9vw] text-[14px] text-[#a8b6c8]" href="/terms/">
                        {tx("terms")}
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <div className="text-[#a8b6c8] lg:text-[0.7vw] text-[11px] font-normal leading-[1vw] tracking-[.08em] text-left uppercase">
                    Platforms
                  </div>
                  <ul className="flex mt-[20px] flex-col">
                    <li className="mt-[10px] lg:text-[0.9vw] text-[14px] text-[#a8b6c8]">Windows PC</li>
                    <li className="mt-[10px] lg:text-[0.9vw] text-[14px] text-[#a8b6c8]">Google Play</li>
                    <li className="mt-[10px] lg:text-[0.9vw] text-[14px] text-[#a8b6c8]">Web / Online</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-[20px]">
          <div className="flex lg:flex-row flex-col flex-wrap justify-between gap-4">
            <div className="text-[12px] leading-[18px] text-left text-[#a8b6c8] lg:w-[50%] w-full">
              © {new Date().getFullYear()} Dremu&apos;s App · Murtessa Afework
            </div>
            <div className="lg:w-[40%] w-full text-[12px] leading-[18px] lg:text-right text-left text-[#a8b6c8] flex lg:justify-end items-center gap-5">
              <button
                type="button"
                className="hover:text-white transition-colors tracking-[0.12em] uppercase"
                onClick={() => {
                  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
                }}
              >
                {tx("backTop")}
              </button>
              <a href={SITE_URL + "/"} className="hover:text-white transition-colors">
                {SITE_URL.replace(/^https?:\/\//, "")}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Footer;
