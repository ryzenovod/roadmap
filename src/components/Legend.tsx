import React from "react";
import { roadmapData } from "../data";
import { RoadmapSide } from "../types";
import { cn } from "../lib/utils";

interface LegendProps {
  activeFilter: RoadmapSide | "All";
  onFilterChange: (filter: RoadmapSide | "All") => void;
}

export function Legend({ activeFilter, onFilterChange }: LegendProps) {
  const filters: { value: RoadmapSide | "All"; label: string; bg: string; text: string; border: string }[] = [
    { value: "All", label: "Все", bg: "bg-muted", text: "text-foreground", border: "border-border" },
    { value: "К", label: "компания", bg: "bg-company", text: "text-company-text", border: "border-company-border" },
    { value: "В", label: "вуз", bg: "bg-university", text: "text-university-text", border: "border-university-border" },
    { value: "ВК", label: "совместно", bg: "bg-joint", text: "text-joint-text", border: "border-joint-border" },
  ];

  return (
    <div className="sticky top-0 z-40 w-full bg-background/95 backdrop-blur-md border-b border-border mb-8 no-print">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 md:gap-4 text-sm font-medium">
          <span className="text-muted-foreground uppercase tracking-wider text-xs font-bold">Легенда и фильтрация:</span>
          <div className="flex flex-wrap gap-2 isolate">
            {filters.map((f) => (
              <button
                key={f.value}
                onClick={() => onFilterChange(f.value)}
                className={cn(
                  "px-4 py-1.5 rounded-full border text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-xs",
                  f.bg, f.text, f.border,
                  activeFilter === f.value ? "ring-2 ring-offset-2 ring-offset-background ring-ring opacity-100" : "opacity-90 hover:opacity-100"
                )}
                aria-pressed={activeFilter === f.value}
                aria-label={`Фильтр площадки: ${f.label}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-muted-foreground bg-muted px-4 py-2 rounded-full border">
          <div className="flex items-center gap-1.5"><span className="text-sm">📥</span> Входные данные</div>
          <div className="w-px h-4 bg-border"></div>
          <div className="flex items-center gap-1.5"><span className="text-sm">📤</span> Выходные данные</div>
        </div>
      </div>
    </div>
  );
}

