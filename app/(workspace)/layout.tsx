import type { ReactNode } from "react";

import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const user = await requireChatGPTUser("/");
  return (
    <AppShell user={{ displayName: user.displayName, email: user.email }}>
      {children}
    </AppShell>
  );
}
