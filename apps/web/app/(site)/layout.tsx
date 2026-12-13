import { BuddyChat } from "@gdg/ui/buddy/buddy-chat";
import { EasterEgg } from "@gdg/ui/motion/easter-egg";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* Reading progress in the four brand colours, driven by a CSS scroll timeline (no JS). */}
      <div aria-hidden="true" className="scroll-progress" />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <EasterEgg />
      <BuddyChat />
    </>
  );
}
