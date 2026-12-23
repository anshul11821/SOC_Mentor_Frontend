import { DeskProvider } from "@/components/desk/desk-context";
import "./desk.css";

/** The Working Desk is one page. The provider holds the learner's record and the chapters opened so far. */
export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <DeskProvider>{children}</DeskProvider>;
}
