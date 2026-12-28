import { Bike, Briefcase, Building2, CarFront, Gift, PawPrint, Shirt, Smartphone, Sofa, Store, Wrench } from "lucide-react";

const ICONS = { car: CarFront, smartphone: Smartphone, sofa: Sofa, shirt: Shirt, bike: Bike, paw: PawPrint, briefcase: Briefcase, store: Store, building: Building2, wrench: Wrench, gift: Gift } as const;

export function BoardIcon({ name, className }: { name: string; className?: string }) {
  const I = ICONS[name as keyof typeof ICONS] ?? Store;
  return <I className={className} strokeWidth={1.75} aria-hidden />;
}
