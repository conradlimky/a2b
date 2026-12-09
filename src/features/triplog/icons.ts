import { BedDouble, Bus, Car, Plane, Ship, Ticket, TrainFront, Utensils, type LucideIcon } from "lucide-react";
import type { ReservationType } from "@/domain/types";

export const RES_ICON: Record<ReservationType, LucideIcon> = {
  flight: Plane,
  lodging: BedDouble,
  car_rental: Car,
  train: TrainFront,
  bus: Bus,
  ferry: Ship,
  restaurant: Utensils,
  activity: Ticket,
  other: Ticket,
};

export const RES_TYPES: ReservationType[] = ["flight", "lodging", "train", "bus", "ferry", "car_rental", "restaurant", "activity", "other"];
/** types that travel between two places (codes and names per end) */
export const TRANSPORT: ReservationType[] = ["flight", "train", "bus", "ferry"];
