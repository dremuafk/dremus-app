import Navbar from "./Navbar";
import MobNavbar from "./MobNavbar";
import Footer from "./Footer";
import SmoothScroll from "./SmoothScroll";

export default function InnerPageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SmoothScroll />
      <div id="top" />
      <Navbar />
      <MobNavbar />
      <main className="relative z-10 bg-[#f0f4f8]">{children}</main>
      <Footer />
    </>
  );
}
