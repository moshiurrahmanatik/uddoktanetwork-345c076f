import { Link } from "@tanstack/react-router";
import { LogOut, Settings, User as UserIcon, LayoutDashboard, ShieldCheck, LogIn } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth, signOut } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { useStaffContext } from "@/hooks/use-staff-context";

export function UserMenu() {
  const { user } = useAuth();
  const { profile, isAdmin } = useProfile();
  const { isAssistant } = useStaffContext();

  if (!user) {
    return (
      <Button asChild size="sm" variant="default">
        <Link to="/auth"><LogIn className="h-4 w-4" /> লগইন</Link>
      </Button>
    );
  }

  const name = profile?.full_name || user.email || "ইউজার";
  const initials = name.trim().slice(0, 2).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 w-9 rounded-full p-0">
          <Avatar className="h-9 w-9 border border-border">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="truncate text-sm font-semibold">
              {profile?.full_name || "অ্যাকাউন্ট"}
              {isAssistant && (
                <span className="ml-1 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">সহকারী</span>
              )}
            </span>
            <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile"><UserIcon /> প্রোফাইল</Link>
        </DropdownMenuItem>
        {!isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/udyokta"><LayoutDashboard /> ড্যাশবোর্ড</Link>
          </DropdownMenuItem>
        )}
        {!isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/workspace"><LayoutDashboard /> আমার ওয়ার্কস্পেস</Link>
          </DropdownMenuItem>
        )}
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/admin"><ShieldCheck /> সুপার এডমিন</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to="/settings"><Settings /> সেটিংস</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut()} className="text-destructive focus:text-destructive">
          <LogOut /> লগআউট
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
