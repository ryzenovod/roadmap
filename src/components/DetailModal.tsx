import React, { useEffect, useRef } from "react";
import { RoadmapNode, RoadmapSide, RoadmapStatus } from "../types";
import { cn } from "../lib/utils";
import * as LucideIcons from "lucide-react";

interface DetailModalProps {
  node: RoadmapNode;
  status: RoadmapStatus;
  blockingParents: { id: string; title: string }[];
  allParents: { id: string; title: string }[];
  allChildren: { id: string; title: string }[];
  onClose: () => void;
  onSetStatus: (status: RoadmapStatus) => void;
}

export function DetailModal({
  node,
  status,
  blockingParents,
  allParents,
  allChildren,
  onClose,
  onSetStatus
}: DetailModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // side translations in pure Russian words per user instructions
  const getSideTextInRussian = (side: RoadmapSide) => {
    switch (side) {
      case "К":
        return "компания";
      case "В":
        return "вуз";
      case "ВК":
      default:
        return "совместно";
    }
  };

  const getProcessTypeText = (side: RoadmapSide) => {
    switch (side) {
      case "К":
        return "Выполняется компанией";
      case "В":
        return "Выполняется ВУЗом";
      case "ВК":
      default:
        return "Совместная коллаборация";
    }
  };

  const sideLabel = getSideTextInRussian(node.side);
  const sideBorderLeft =
    node.side === "К"
      ? "border-l-8 border-company-border"
      : node.side === "В"
      ? "border-l-8 border-university-border"
      : "border-l-8 border-joint-border";

  const sideTagBg =
    node.side === "К"
      ? "bg-red-100 text-red-900 font-bold dark:bg-red-900/40 dark:text-red-200"
      : node.side === "В"
      ? "bg-blue-100 text-blue-900 font-bold dark:bg-blue-900/40 dark:text-blue-200"
      : "bg-purple-100 text-purple-950 font-bold dark:bg-purple-900/40 dark:text-purple-200";

  // Escape to close and focus trap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
      if (e.key === "Tab" && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length > 0) {
          const firstElement = focusableElements[0] as HTMLElement;
          const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

          if (e.shiftKey) { // Shift + Tab
            if (document.activeElement === firstElement) {
              lastElement.focus();
              e.preventDefault();
            }
          } else { // Tab basic
            if (document.activeElement === lastElement) {
              firstElement.focus();
              e.preventDefault();
            }
          }
        }
      }
    };
    
    document.addEventListener("keydown", handleKeyDown);
    setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    document.body.style.overflow = "hidden";
    
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm transition-opacity animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={modalRef}
        className={cn(
          "w-full max-w-2xl bg-card text-slate-900 dark:text-slate-100 rounded-[24px] shadow-2xl overflow-hidden max-h-[90vh] sm:max-h-[85vh] border border-border flex flex-col transition-transform animate-in zoom-in-95 duration-200",
          sideBorderLeft
        )}
      >
        {/* Sticky detail header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-slate-50 dark:bg-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-widest text-[#5f6368] dark:text-slate-400 uppercase">
              ЭТАП #{node.id}
            </span>
            <span className={cn("text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full", sideTagBg)}>
              {sideLabel}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <LucideIcons.Clock className="w-3.5 h-3.5 text-muted-foreground" />
              {node.duration}
            </span>
          </div>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Закрыть окно"
          >
            <LucideIcons.X className="w-5 h-5" />
          </button>
        </div>

        {/* Content detail wrapper */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Main Title Heading */}
          <div>
            <h2 id="modal-title" className="text-2xl font-semibold text-foreground leading-tight">
              {node.title}
            </h2>
          </div>

          {/* Description section - Opaque White Surface with subtle border */}
          <div>
            <h4 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase mb-2">Описание этапа</h4>
            <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-border/80">
              {node.description || "Описание не указано в исходном роадмапе."}
            </div>
          </div>

          {/* Resource dual grid box - strictly opaque containers with border */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-sky-50 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/50 rounded-2xl p-4 flex flex-col gap-1.5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-widest text-sky-700 dark:text-sky-300 flex items-center gap-1">
                <span className="text-base" role="img" aria-label="Inbox">📥</span> Входные данные / ресурсы
              </div>
              <p className="text-xs text-slate-900 dark:text-slate-100 font-semibold leading-relaxed">
                {node.input || "—"}
              </p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 rounded-2xl p-4 flex flex-col gap-1.5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <span className="text-base" role="img" aria-label="Output">📤</span> Выходной результат
              </div>
              <p className="text-xs text-slate-900 dark:text-slate-100 font-semibold leading-relaxed">
                {node.output || "—"}
              </p>
            </div>
          </div>

          {/* Meta rows with Opaque styling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h4 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase mb-1.5">Выполняют / ответственные</h4>
              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-border text-sm font-semibold text-slate-800 dark:text-slate-200">
                <LucideIcons.Users className="w-4 h-4 text-slate-400" />
                <span>{node.responsible}</span>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase mb-1.5">Тип процесса</h4>
              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-border text-sm font-semibold text-slate-800 dark:text-slate-200">
                <LucideIcons.BrainCircuit className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                <span>{getProcessTypeText(node.side)}</span>
              </div>
            </div>
          </div>

          {/* Graph relationships Section representing strict DAG links */}
          <div className="border-t border-border pt-5">
            <h3 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase mb-3">Связи в ациклическом графе (DAG)</h3>
            <div className="space-y-3">
              <div>
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1 mb-1.5">
                  <LucideIcons.CornerLeftDown className="w-3.5 h-3.5 text-emerald-500" />
                  Требуется завершить до старта:
                </span>
                {allParents.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    {allParents.map(parent => (
                      <div key={parent.id} className="text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 p-2 rounded-lg flex items-center gap-2">
                        <span className="bg-emerald-500 text-white font-semibold px-1.5 py-0.5 rounded text-[10px]">#{parent.id}</span>
                        <span className="text-slate-800 dark:text-slate-200">{parent.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-medium text-muted-foreground italic pl-5">Нет (стартовый этап)</span>
                )}
              </div>

              <div className="pt-2">
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1 mb-1.5">
                  <LucideIcons.CornerRightUp className="w-3.5 h-3.5 text-amber-500" />
                  Разблокирует после завершения:
                </span>
                {allChildren.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    {allChildren.map(child => (
                      <div key={child.id} className="text-xs font-semibold bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/50 p-2 rounded-lg flex items-center gap-2">
                        <span className="bg-amber-400 text-slate-900 font-semibold px-1.5 py-0.5 rounded text-[10px]">#{child.id}</span>
                        <span className="text-slate-800 dark:text-slate-200">{child.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-medium text-muted-foreground italic pl-5">Нет (финальный этап)</span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive State Status Box */}
          <div className="border-t border-border pt-5 bg-slate-50 dark:bg-slate-800/45 p-4 rounded-2xl border border-border">
            <h4 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase mb-3">Управление статусом</h4>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-200">Текущий статус:</span>
                  <span className={cn(
                    "px-2.5 py-1 text-xs uppercase font-semibold rounded-full border shadow-sm",
                    status === "done" && "bg-emerald-100 text-emerald-950 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900",
                    status === "in_progress" && "bg-amber-100 text-[#a05a00] border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900",
                    status === "available" && "bg-sky-100 text-[#0060a0] border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900",
                    status === "blocked" && "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                  )}>
                    {status === "done" && "выполнен"}
                    {status === "in_progress" && "в процессе"}
                    {status === "available" && "доступен"}
                    {status === "blocked" && "заблокирован"}
                  </span>
                </div>
                {status === "blocked" && blockingParents.length > 0 && (
                  <p className="text-xs text-red-500 dark:text-red-400 font-semibold">
                    Заблокировано! Ожидает завершения этапов: {blockingParents.map(p => `#${p.id}`).join(", ")}
                  </p>
                )}
              </div>

              {/* Status workflow action buttons */}
              <div className="flex flex-wrap gap-2">
                {status === "blocked" && (
                  <button disabled className="px-4 py-2 text-xs font-bold text-slate-400 bg-slate-50 dark:bg-slate-800/40 border border-border rounded-xl cursor-not-allowed">
                    Начать невозможно
                  </button>
                )}
                {status === "available" && (
                  <button
                    onClick={() => onSetStatus("in_progress")}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all rounded-xl shadow-md cursor-pointer flex items-center gap-1"
                  >
                    <LucideIcons.Play className="w-3.5 h-3.5 fill-white" />
                    Начать этап
                  </button>
                )}
                {status === "in_progress" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => onSetStatus("done")}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition-all rounded-xl shadow-md cursor-pointer flex items-center gap-1"
                    >
                      <LucideIcons.Check className="w-3.5 h-3.5 stroke-[3]" />
                      Отметить выполненным
                    </button>
                  </div>
                )}
                {status === "done" && (
                  <button
                    onClick={() => onSetStatus("available")}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all rounded-xl border border-slate-200 dark:border-slate-600 shadow-sm cursor-pointer flex items-center gap-1"
                  >
                    <LucideIcons.RotateCcw className="w-3.5 h-3.5" />
                    Вернуть в работу
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
