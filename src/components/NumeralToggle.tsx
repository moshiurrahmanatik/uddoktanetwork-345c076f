import { Button } from "@/components/ui/button";
import { numeralStore, useBnNumerals } from "@/lib/numerals";

export function NumeralToggle() {
  const isBn = useBnNumerals();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => numeralStore.toggle()}
      aria-label={isBn ? "ইংরেজি সংখ্যা দেখান" : "বাংলা সংখ্যা দেখান"}
      title={isBn ? "ইংরেজি সংখ্যা (123)" : "বাংলা সংখ্যা (১২৩)"}
      className="h-9 w-9 text-xs font-bold"
    >
      {isBn ? "১২৩" : "123"}
    </Button>
  );
}
