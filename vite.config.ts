import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative asset paths let the build be served from any folder on any host.
export default defineConfig({ base: "./", plugins: [react()] });
