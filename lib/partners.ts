import { resolveMediaUrl } from "./paths";

export type PartnerLogo = {
  id: string;
  name: string;
  logo: string;
};

/** Placeholder partner marks for the home marquee (fictional brands). */
export const partnerLogos: PartnerLogo[] = [
  { id: "nova-grid", name: "Nova Grid", logo: "/partners/logo-1.jpg" },
  { id: "orbit-labs", name: "Orbit Labs", logo: "/partners/logo-2.jpg" },
  { id: "ribbon-soft", name: "Ribbon Soft", logo: "/partners/logo-3.jpg" },
  { id: "field-pin", name: "Field Pin", logo: "/partners/logo-4.jpg" },
  { id: "shield-rise", name: "Shield Rise", logo: "/partners/logo-5.jpg" },
  { id: "node-arc", name: "Node Arc", logo: "/partners/logo-6.jpg" },
];

export function getPartnerLogos(): PartnerLogo[] {
  return partnerLogos.map((p) => ({
    ...p,
    logo: resolveMediaUrl(p.logo),
  }));
}
