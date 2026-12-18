import { createRoot } from "react-dom/client";
import "../app/globals.css";
import { AppShell } from "../components/app-shell";
import { buildBoot } from "../lib/dataset";
import { bootOffline } from "./engine";

bootOffline();

const root = document.getElementById("root");
if (!root) throw new Error("缺少页面根节点");
createRoot(root).render(<AppShell boot={buildBoot(false)} />);
