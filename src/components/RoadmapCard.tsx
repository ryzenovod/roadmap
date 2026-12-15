import React from "react";
import { RoadmapNode, RoadmapStatus } from "../types";
import { cn } from "../lib/utils";
import * as LucideIcons from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

interface RoadmapCardProps {
  node: RoadmapNode;
  dependencies: string[];
  isDimmed: boolean;
  status: RoadmapStatus;
  relationHighlight: "none" | "active" | "parent" | "child" | "dimmed";
  onClick: () => void;
  onHoverStart: () => void;
  onHoverEnd: () => void;
  onToggleStatus: (e: React.MouseEvent) => void;
}

export function RoadmapCard({
  node,
  dependencies,
  isDimmed,
  status,
  relationHighlight,
  onClick,
  onHoverStart,
  onHoverEnd,
  onToggleStatus
}: RoadmapCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const IconComponent = (LucideIcons as any)[node.icon] || LucideIcons.CircleHelp;

  // Colors according to original logic
  const getSideStyles = (side: string) => {
    switch (side) {
      case "К":
        return {
          bg: "bg-company",
          border: "border-company-border",
          badgeBg: "bg-company-badge",
          badgeText: "text-foreground",
          text: "text-company-text",
        };
      case "В":
        return {
          bg: "bg-university",
          border: "border-university-border",
          badgeBg: "bg-university-badge",
          badgeText: "text-foreground",
          text: "text-university-text",
        };
      case "ВК":
      default:
        return {
          bg: "bg-joint",
          border: "border-joint-border",
          badgeBg: "bg-joint-badge",
          badgeText: "text-foreground",
          text: "text-joint-text",
        };
    }
  };

  const styles = getSideStyles(node.side);

  // Dependency explanation text
  let depText = "";
  if (dependencies.length > 0) {
    depText = dependencies.length === 1 
      ? `После этапа: ${dependencies[0]}` 
      : `После этапов: ${dependencies.join(", ")}`;
  }

  // Handle keypress for keyboard accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  };

  // Determine relation highlight border/shadow styles
  const getHighlightClass = () => {
    switch (relationHighlight) {
      case "active":
        return "ring-2 ring-[#8E55B5] border-joint-border scale-[1.02] shadow-lg z-20";
      case "parent":
        return "ring-2 ring-emerald-500 border-emerald-500 scale-[1.01] shadow-emerald-200/60 z-10";
      case "child":
        return "ring-2 ring-amber-500 border-amber-500 scale-[1.01] shadow-amber-200/60 z-10";
      case "dimmed":
        return "opacity-45 grayscale-[0.3]";
      default:
        return isDimmed ? "opacity-30 scale-95" : "hover:border-ring";
    }
  };

  // Status visual attributes
  const getStatusIndicator = () => {
    switch (status) {
      case "done":
        return {
          icon: <LucideIcons.CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
          bg: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
          label: "Завершён",
          checkboxStyle: "bg-emerald-500 border-emerald-600 text-white"
        };
      case "in_progress":
        return {
          icon: <LucideIcons.Loader2 className="w-5 h-5 text-amber-600 dark:text-amber-400 animate-spin" />,
          bg: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
          label: "В процессе",
          checkboxStyle: "bg-amber-400 border-amber-500 text-white"
        };
      case "available":
        return {
          icon: <LucideIcons.Play className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
          bg: "bg-sky-50 text-sky-800 border-sky-100 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800",
          label: "Доступен",
          checkboxStyle: "bg-background border-sky-400 hover:bg-accent"
        };
      case "blocked":
      default:
        return {
          icon: <LucideIcons.Lock className="w-4 h-4 text-muted-foreground" />,
          bg: "bg-muted text-muted-foreground border-border",
          label: "Заблокирован",
          checkboxStyle: "bg-muted border-border text-gray-300 cursor-not-allowed"
        };
    }
  };

  const statusIndicator = getStatusIndicator();

  return (
    <motion.div
      initial={shouldReduceMotion ? {} : { opacity: 0, y: 15 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-20px" }}
      onHoverStart={onHoverStart}
      onHoverEnd={onHoverEnd}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`Этап ${node.id}: ${node.title}. Состояние: ${statusIndicator.label}`}
      className={cn(
        "flex flex-col rounded-xl border text-card-foreground shadow-sm relative p-5 overflow-hidden h-full cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
        styles.bg,
        styles.border,
        getHighlightClass()
      )}
    >
      <div className="flex flex-col gap-3 h-full">
        {/* Header bar */}
        <div className="flex items-center justify-between gap-2">
          {/* Stage badge and Progress tick box */}
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "flex items-center justify-center w-8 h-8 rounded-full font-semibold text-sm shadow-xs",
                styles.badgeBg,
                styles.badgeText
              )}
            >
              {node.id}
            </div>

            {/* Checkbox button directly on Card for productivity */}
            <button
              onClick={onToggleStatus}
              disabled={status === "blocked"}
              className={cn(
                "w-6 h-6 rounded-md border flex items-center justify-center transition-all cursor-pointer shadow-sm relative group/btn",
                statusIndicator.checkboxStyle
              )}
              title={status === "blocked" ? "Этап заблокирован — завершите предыдущие задачи!" : `Переключить статус этапа: ${node.title}`}
              aria-label={`Отметить этап ${node.id} как выполненный`}
            >
              {status === "done" && <LucideIcons.Check className="w-4 h-4 stroke-[3]" />}
              {status === "in_progress" && <div className="w-2 h-2 rounded-full bg-white" />}
              {status === "available" && <div className="w-2 h-2 rounded-full bg-sky-200 opacity-0 group-hover/btn:opacity-100 transition-opacity" />}
            </button>
          </div>

          {/* Icon representing the item */}
          <div className="flex items-center gap-2">
            {/* Minimal state pill */}
            <div className={cn("text-[10px] font-bold px-2 py-1 rounded-full border shadow-sm flex items-center gap-1", statusIndicator.bg)}>
              {statusIndicator.icon}
              <span className="uppercase tracking-wider">{statusIndicator.label}</span>
            </div>
            <IconComponent className={cn("w-5 h-5 opacity-90", styles.text)} aria-hidden="true" />
          </div>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold leading-snug text-foreground mt-1 hover:text-foreground transition-colors">
          {node.title}
        </h3>

        {/* Description (shrunk slightly to keep cards compact) */}
        {node.description && (
          <p className="text-xs text-foreground bg-background/60 p-2.5 rounded-xl border border-border leading-relaxed line-clamp-3">
            {node.description}
          </p>
        )}

        {/* Duration / Responsible section */}
        <div className="flex flex-wrap items-center gap-2 mt-auto pt-1 text-[11px] font-semibold">
          <div className="flex items-center gap-1 bg-background/60 px-2.5 py-1 rounded-md border border-border text-foreground">
            <LucideIcons.Clock className="w-3 h-3 text-muted-foreground" />
            {node.duration}
          </div>
          <div className="flex items-center gap-1 bg-background/60 px-2.5 py-1 rounded-md border border-border text-foreground max-w-[170px]">
            <LucideIcons.Users className="w-3 h-3 text-muted-foreground" />
            <span className="truncate" title={node.responsible}>{node.responsible}</span>
          </div>
        </div>

        {/* Dynamic input output box */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
          <div className="bg-background/60 border border-border rounded-lg p-2 flex flex-col justify-between">
            <span className="font-semibold text-muted-foreground uppercase tracking-widest leading-none mb-1">📥 Вход</span>
            <span className="font-medium text-foreground leading-tight line-clamp-1" title={node.input}>{node.input}</span>
          </div>
          <div className="bg-background/60 border border-border rounded-lg p-2 flex flex-col justify-between">
            <span className="font-semibold text-muted-foreground uppercase tracking-widest leading-none mb-1">📤 Выход</span>
            <span className="font-medium text-foreground leading-tight line-clamp-1" title={node.output}>{node.output}</span>
          </div>
        </div>

        {/* Dependency Label */}
        {depText && (
          <div className="pt-2 border-t border-border flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
             <LucideIcons.GitMerge className="w-3.5 h-3.5 text-muted-foreground stroke-[2.5]" />
             <span>{depText}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
