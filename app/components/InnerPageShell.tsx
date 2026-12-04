import Navbar from "./Navbar";
import MobNavbar from "./MobNavbar";
import Footer from "./Footer";
import ScrollToTop from "./ScrollToTop";
import DeferredSmoothScroll from "./DeferredSmoothScroll";

export default function InnerPageShell({
  children,
  bare = false,
}: {
  children: React.ReactNode;
  bare?: boolean;
}) {
  if (bare) {
    return <main className="relative z-10 min-h-screen bg-[#f0f4f8]">{children}</main>;
  }

  return (
    <>
      <DeferredSmoothScroll />
      <div id="top" />
      <Navbar />
      <MobNavbar />
      <div data-scroll-extent>
        <main className="relative z-10 bg-[#f0f4f8]">{children}</main>
        <Footer />
      </div>
      <ScrollToTop />
    </>
  );
}
