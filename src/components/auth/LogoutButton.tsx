"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import Button from "@/components/ui/Button";

export default function LogoutButton() {
  return (
    <Button
      variant="danger-light"
      className="gap-2"
      onClick={() => signOut({ redirectTo: "/" })}
    >
      <LogOut size={16} />
      ออกจากระบบ
    </Button>
  );
}
