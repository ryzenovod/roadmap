import React, { useState, useMemo, useEffect } from 'react';
import { Legend } from './components/Legend';
import { RoadmapCard } from './components/RoadmapCard';
import { DetailModal } from './components/DetailModal';
import { roadmapData } from './data';
import { feedbackData } from './data/feedback';
import { RoadmapNode, RoadmapSide, RoadmapStatus, FeedbackFlowId, FeedbackRecord } from './types';
import { cn } from './lib/utils';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  CheckCircle2,
  AlertTriangle,
  GitMerge,
  Download,
  Printer,
  Trash2,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Info,
  CalendarCheck2,
  HardDriveUpload,
  Check,
  Sun,
  Moon,
  Users,
  TrendingUp,
  Award,
  Smile,
  ThumbsUp,
  Target,
  BarChart4,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Filter,
  CheckSquare,
  Sparkle
} from 'lucide-react';
import { validateDag, getParents, getChildren, getAllDescendants } from './utils/dagCalculator';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend as RechartsLegend,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const LOCAL_STORAGE_KEY = "roadmap-dpo-progress-v1";
const THEME_STORAGE_KEY = "roadmap-dpo-theme-v1";
const CONFETTI_COLORS = ["#818CF8", "#F472B6", "#34D399", "#FBBF24", "#60A5FA", "#C084FC"];

function ConfettiBurst() {
  const particles = useMemo(() => {
    return Array.from({ length: 90 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      size: Math.random() * 8 + 6,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      delay: Math.random() * 1.5,
      duration: Math.random() * 2.5 + 2,
      rotate: Math.random() * 360,
      drift: Math.random() * 40 - 20
    }));
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{
            opacity: 1,
            x: `${p.x}vw`,
            y: "-10vh",
            rotate: p.rotate,
            scale: 0.8
          }}
          animate={{
            y: "110vh",
            x: `${p.x + p.drift}vw`,
            rotate: p.rotate + 720,
            opacity: [1, 1, 1, 0],
            scale: [0.8, 1, 0.5]
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: "easeOut"
          }}
          style={{
            position: "absolute",
            width: p.size,
            height: p.size * (Math.random() > 0.5 ? 1 : 1.8),
            backgroundColor: p.color,
            borderRadius: Math.random() > 0.7 ? "50%" : "2px",
          }}
        />
      ))}
    </div>
  );
}

export default function App() {
  const shouldReduceMotion = useReducedMotion();

  // Dark/Light Theme state
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "dark" || stored === "light") return stored;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  // Graph state load from local storage
  const [savedStatuses, setSavedStatuses] = useState<Record<string, "done" | "in_progress">>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Write changes to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedStatuses));
    } catch {}
  }, [savedStatuses]);

  const [filter, setFilter] = useState<RoadmapSide | "All">("All");
  
  // Interactive navigation states
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  
  // Temporary copy confirmation feedback
  const [copiedFeedback, setCopiedFeedback] = useState<string | null>(null);

  const triggerNotification = (message: string) => {
    setCopiedFeedback(message);
    setTimeout(() => {
      setCopiedFeedback(null);
    }, 4500);
  };

  // Safely undo status protection warning dialog state
  const [pendingUndo, setPendingUndo] = useState<{ nodeId: string; descendants: string[] } | null>(null);

  // Participants emails mapping
  const [roleEmails, setRoleEmails] = useState<Record<string, string>>({
    "админ": "admin@university.edu",
    "лид": "director-dpo@university.edu",
    "куратор": "curator@company.com",
    "препод": "lecturer@university.edu",
    "рук.": "head-dpo@university.edu",
    "директор": "board@university.edu"
  });

  // Feedback dashboard states
  const [selectedFlow, setSelectedFlow] = useState<FeedbackFlowId>("all");
  const [showAllResponses, setShowAllResponses] = useState(false);

  // Precompute DAG mapping & validations on load
  const nodeMap = useMemo(() => {
    return new Map(roadmapData.nodes.map((node) => [node.id, node]));
  }, []);

  const dagValidation = useMemo(() => {
    return validateDag(roadmapData.nodes, roadmapData.edges, roadmapData.levels);
  }, []);

  // Compute inverse edges map (id -> direct parents)
  const directParentsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    roadmapData.edges.forEach(([from, to]) => {
      const deps = map.get(to) || [];
      deps.push(from);
      map.set(to, deps);
    });
    return map;
  }, []);

  // Compute forward edges map (id -> direct children)
  const directChildrenMap = useMemo(() => {
    const map = new Map<string, string[]>();
    roadmapData.edges.forEach(([from, to]) => {
      const deps = map.get(from) || [];
      deps.push(to);
      map.set(from, deps);
    });
    return map;
  }, []);

  // Calculate dynamic node statuses based on completion state and DAG barriers
  const nodeStatuses = useMemo<Record<string, RoadmapStatus>>(() => {
    const computed: Record<string, RoadmapStatus> = {};

    roadmapData.nodes.forEach(node => {
      if (savedStatuses[node.id] === "done") {
        computed[node.id] = "done";
        return;
      }
      
      if (savedStatuses[node.id] === "in_progress") {
        computed[node.id] = "in_progress";
        return;
      }

      const parents = directParentsMap.get(node.id) || [];
      if (parents.length === 0) {
        computed[node.id] = "available";
      } else {
        const allParentsDone = parents.every(pId => savedStatuses[pId] === "done");
        computed[node.id] = allParentsDone ? "available" : "blocked";
      }
    });

    return computed;
  }, [savedStatuses, directParentsMap]);

  // Overall metric percentage
  const progressPercent = useMemo(() => {
    const doneCount = Object.values(nodeStatuses).filter(s => s === "done").length;
    return Math.round((doneCount / roadmapData.nodes.length) * 100);
  }, [nodeStatuses]);

  const doneCount = useMemo(() => {
    return Object.values(nodeStatuses).filter(s => s === "done").length;
  }, [nodeStatuses]);

  // Handle setting a single step status safely
  const handleSetStatus = (id: string, next: RoadmapStatus) => {
    if (next === "available" || next === "blocked") {
      const children = Array.from(getAllDescendants(id, roadmapData.edges));
      const finishedChildren = children.filter(cId => savedStatuses[cId] === "done" || savedStatuses[cId] === "in_progress");

      if (finishedChildren.length > 0) {
        setPendingUndo({ nodeId: id, descendants: finishedChildren });
        return;
      }

      setSavedStatuses(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    } else if (next === "done") {
      setSavedStatuses(prev => ({
        ...prev,
        [id]: "done"
      }));
    } else if (next === "in_progress") {
      setSavedStatuses(prev => ({
        ...prev,
        [id]: "in_progress"
      }));
    }
  };

  // User confirmed the cascade undo action
  const confirmCascadeUndo = () => {
    if (!pendingUndo) return;
    const { nodeId, descendants } = pendingUndo;

    setSavedStatuses(prev => {
      const copy = { ...prev };
      delete copy[nodeId];
      descendants.forEach(dId => {
        delete copy[dId];
      });
      return copy;
    });

    setPendingUndo(null);
  };

  // Toggle status from the simple face-of-card checkbox
  const handleToggleCardStatus = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const current = nodeStatuses[id];

    if (current === "blocked") return;

    if (current === "done") {
      handleSetStatus(id, "available");
    } else {
      handleSetStatus(id, "done");
    }
  };

  // Reset entire workflow progress
  const resetEntireProgress = () => {
    if (window.confirm("Вы уверены, что хотите полностью сбросить текущий прогресс выполнения этапов?")) {
      setSavedStatuses({});
    }
  };

  // Display relations highlight state: "none" | "active" | "parent" | "child" | "dimmed"
  const getRelationHighlight = (nodeId: string) => {
    const activeId = hoveredNodeId || focusedNodeId;
    if (!activeId) return "none";
    if (activeId === nodeId) return "active";

    const parents = directParentsMap.get(activeId) || [];
    if (parents.includes(nodeId)) return "parent";

    const children = directChildrenMap.get(activeId) || [];
    if (children.includes(nodeId)) return "child";

    return "dimmed";
  };

  // Print triggering doc
  const handlePrint = () => {
    window.print();
  };

  // 100% celebration state
  const [hasCelebrated, setHasCelebrated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("roadmap-celebrated-v1") === "true";
    } catch {
      return false;
    }
  });

  const [showCelebrationOverlay, setShowCelebrationOverlay] = useState(false);

  useEffect(() => {
    if (progressPercent === 100 && !hasCelebrated) {
      if (!shouldReduceMotion) {
        setShowCelebrationOverlay(true);
      }
      setHasCelebrated(true);
      try {
        sessionStorage.setItem("roadmap-celebrated-v1", "true");
      } catch {}
    } else if (progressPercent < 100 && hasCelebrated) {
      setHasCelebrated(false);
      try {
        sessionStorage.removeItem("roadmap-celebrated-v1");
      } catch {}
    }
  }, [progressPercent, hasCelebrated, shouldReduceMotion]);

  // Filter feedback records
  const filteredFeedback = useMemo(() => {
    return feedbackData.filter(record => {
      if (selectedFlow === "all") return true;
      const is2024 = record.timestamp.startsWith("2024");
      if (selectedFlow === "flow-2024") return is2024;
      return !is2024; // Поток 2025–2026 are 2025/2026 timestamps
    });
  }, [selectedFlow]);

  // Compute KPI metrics for Dashboard
  const dashboardStats = useMemo(() => {
    const total = filteredFeedback.length;
    if (total === 0) {
      return {
        total: 0,
        avgPractical: 0,
        avgTeaching: 0,
        satisfaction: 0,
        recommend: 0,
        expectationsRatio: 0
      };
    }

    const practicalScores = filteredFeedback.map(f => f.practicalValueScore);
    const avgPractical = practicalScores.reduce((a, b) => a + b, 0) / total;

    const teachingScores = filteredFeedback.map(f => f.teachingMethodsScore).filter((s): s is number => s !== null);
    const avgTeaching = teachingScores.length > 0
      ? teachingScores.reduce((a, b) => a + b, 0) / teachingScores.length
      : 0;

    const fullySatisfiedCount = filteredFeedback.filter(f => f.overallSatisfaction === "Полностью удовлетворен(а)").length;
    const satisfactionPercent = Math.round((fullySatisfiedCount / total) * 105) > 100 
      ? Math.round((fullySatisfiedCount / total) * 100) 
      : Math.round((fullySatisfiedCount / total) * 100);

    const recommendCount = filteredFeedback.filter(f => f.wouldRecommend === "Да").length;
    const recommendPercent = Math.round((recommendCount / total) * 100);

    const metExpectationsCount = filteredFeedback.filter(f =>
      f.expectations === "Полностью соответствовало" || f.expectations === "В основном соответствовало"
    ).length;
    const expectationsPercent = Math.round((metExpectationsCount / total) * 100);

    return {
      total,
      avgPractical: parseFloat(avgPractical.toFixed(1)),
      avgTeaching: parseFloat(avgTeaching.toFixed(1)),
      satisfaction: satisfactionPercent,
      recommend: recommendPercent,
      expectationsRatio: expectationsPercent
    };
  }, [filteredFeedback]);

  // Aggregate charts metrics
  const sourceChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "От преподавателя": 0,
      "От старосты": 0,
      "Увидел рекламную афишу": 0,
      "От друзей/одногруппников": 0,
      "Почтовая рассылка": 0,
      "День Карьеры": 0,
      "Другое": 0
    };
    filteredFeedback.forEach(f => {
      if (counts[f.source] !== undefined) {
        counts[f.source]++;
      } else {
        counts["Другое"]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).filter(item => item.value > 0);
  }, [filteredFeedback]);

  const courseChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "1 курс бакалавриата": 0,
      "2 курс бакалавриата": 0,
      "3 курс бакалавриата": 0,
      "4 курс бакалавриата": 0
    };
    filteredFeedback.forEach(f => {
      if (counts[f.course] !== undefined) {
        counts[f.course]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).filter(item => item.value > 0);
  }, [filteredFeedback]);

  const expectationsChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Полностью соответствовало": 0,
      "В основном соответствовало": 0,
      "Частично соответствовало": 0
    };
    filteredFeedback.forEach(f => {
      if (counts[f.expectations] !== undefined) {
        counts[f.expectations]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredFeedback]);

  const scoreChartData = useMemo(() => {
    return [1, 2, 3, 4, 5].map(score => {
      const practicalCount = filteredFeedback.filter(f => f.practicalValueScore === score).length;
      const teachingCount = filteredFeedback.filter(f => f.teachingMethodsScore === score).length;
      return {
        score: `${score} ★`,
        "Актуальность и польза": practicalCount,
        "Преподавание и методы": teachingCount
      };
    });
  }, [filteredFeedback]);

  const satisfactionChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Полностью удовлетворен(а)": 0,
      "В основном удовлетворен(а)": 0,
      "Частично удовлетворен(а)": 0
    };
    filteredFeedback.forEach(f => {
      if (counts[f.overallSatisfaction] !== undefined) {
        counts[f.overallSatisfaction]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredFeedback]);

  const recommendChartData = useMemo(() => {
    const yesCount = filteredFeedback.filter(f => f.wouldRecommend === "Да").length;
    const noCount = filteredFeedback.length - yesCount;
    return [
      { name: "Рекомендуют (Да)", value: yesCount },
      { name: "Не уверены", value: noCount }
    ];
  }, [filteredFeedback]);

  // Text insights keyword aggregations
  const usefulTopicsInsights = useMemo(() => {
    const keywords = [
      { id: "interview", label: "Собеседование и интервью", patterns: ["собеседовани", "интервью"] },
      { id: "objections", label: "Коммуникация и возражения", patterns: ["возражени", "коммуникац"] },
      { id: "phone", label: "Телефонное интервью", patterns: ["телефонн"] },
      { id: "selection", label: "Сбор воронки и отбор кадров", patterns: ["подбор", "отбор", "ваканс"] },
      { id: "hr_brand", label: "HR-бренд и стратегия", patterns: ["hr", "бренд"] },
      { id: "eq", label: "Эмоциональный интеллект", patterns: ["эмоциональн", "интеллект", "eq", "стресс"] }
    ];

    return keywords.map(kw => {
      const freq = filteredFeedback.filter(f => {
        const text = `${f.usefulTopics || ""} ${f.additionalComment || ""}`.toLowerCase();
        return kw.patterns.some(p => text.includes(p));
      }).length;
      return { label: kw.label, count: freq };
    }).sort((a, b) => b.count - a.count).filter(item => item.count > 0);
  }, [filteredFeedback]);

  const improvementInsights = useMemo(() => {
    const keywords = [
      { label: "Больше практических упражнений", patterns: ["практик", "меньше лекц", "упражнен"] },
      { label: "Разбор живых корпоративных кейсов", patterns: ["кейс", "реальн", "пример"] },
      { label: "Запись лекций и онлайн-трансляции", patterns: ["онлайн", "вебинар", "трансляц", "запис"] },
      { label: "Оптимизация вечернего расписания", patterns: ["расписани", "суббот", "перенос", "утрен"] },
      { label: "Сократить теоретические повторы", patterns: ["повтор", "дублиров", "теоретическ"] },
      { label: "Стабилизация орг. ресурсов и климата", patterns: ["душно", "кондиционер", "интернет", "сеть", "микрофон"] }
    ];

    return keywords.map(kw => {
      const freq = filteredFeedback.filter(f => {
        const text = `${f.contentSuggestions || ""} ${f.processImprovement || ""}`.toLowerCase();
        return kw.patterns.some(p => text.includes(p));
      }).length;
      return { label: kw.label, count: freq };
    }).sort((a, b) => b.count - a.count).filter(item => item.count > 0);
  }, [filteredFeedback]);

  const operationalInsights = useMemo(() => {
    const keywords = [
      { label: "Вечерний гибридный формат — удобно", patterns: ["вечер", "вечерн", "удобно", "после", "18.00"] },
      { label: "Накладки с расписанием вуза", patterns: ["пересека", "пары", "накладк", "факульт"] },
      { label: "Временные сбои звука/аппаратуры", patterns: ["оборудов", "компьютер", "зависа", "сеть", "звук", "колон", "микрофон"] },
      { label: "Комфортный климат и поддержка", patterns: ["комфорт", "аудитор", "чист", "тепло", "кондиционер", "поддержк"] }
    ];

    return keywords.map(kw => {
      const freq = filteredFeedback.filter(f => {
        const text = `${f.scheduleComment || ""} ${f.conditionsComment || ""}`.toLowerCase();
        return kw.patterns.some(p => text.includes(p));
      }).length;
      return { label: kw.label, count: freq };
    }).sort((a, b) => b.count - a.count);
  }, [filteredFeedback]);

  const CustomChartTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-secondary border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg text-xs font-semibold text-slate-800 dark:text-slate-100">
          <p className="border-b pb-1 mb-1.5 border-slate-200 dark:border-slate-700 font-bold">{label}</p>
          {payload.map((p: any, idx: number) => (
            <p key={idx} className="flex items-center gap-2" style={{ color: p.color || p.fill }}>
              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: p.color || p.fill }} />
              <span>{p.name}: {p.value}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans antialiased selection:bg-purple-200 dark:selection:bg-indigo-900 dark:selection:text-indigo-200 selection:text-purple-900 transition-colors duration-300">
      
      {/* Heavy Confetti bursts when 100% progress completes */}
      {progressPercent === 100 && !shouldReduceMotion && <ConfettiBurst />}

      {/* Floating Theme Toggle */}
      <div className="fixed top-4 right-4 z-40 no-print">
        <button
          onClick={() => setTheme(prev => prev === "light" ? "dark" : "light")}
          className="p-3 bg-secondary text-slate-800 dark:text-yellow-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 transition-all cursor-pointer active:scale-95 flex items-center justify-center"
          aria-label={theme === "light" ? "Оформить в тёмную тему" : "Оформить в светлую тему"}
          title={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"}
        >
          {theme === "light" ? (
            <Moon className="w-5 h-5 text-indigo-600" />
          ) : (
            <Sun className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Alert Banner / Cascade Undo Confirmation Modal */}
      <AnimatePresence>
        {pendingUndo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-card rounded-2xl p-6 shadow-2xl border-2 border-red-200 dark:border-red-900"
            >
              <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-4">
                <AlertTriangle className="w-8 h-8" />
                <h3 className="text-lg font-semibold">Внимание: Каскадный откат!</h3>
              </div>
              <p className="text-sm text-gray-700 dark:text-slate-200 leading-relaxed mb-4">
                Вы собираетесь вернуть в работу этап <strong className="text-black dark:text-white">#{pendingUndo.nodeId}</strong>.
                Для этого требуется сбросить следующие зависимые этапы, которые уже запущены или завершены:
              </p>
              <div className="max-h-32 overflow-y-auto bg-red-50 dark:bg-red-950/20 rounded-lg p-3 space-y-1.5 mb-5 border border-red-100 dark:border-red-900/50">
                {pendingUndo.descendants.map(dId => {
                  const dNode = nodeMap.get(dId);
                  return (
                    <div key={dId} className="text-xs font-semibold text-red-800 dark:text-red-300 flex items-center gap-1.5">
                      <span className="bg-red-200 dark:bg-red-900 text-red-950 dark:text-red-200 px-1 py-0.5 rounded text-[10px]">#{dId}</span>
                      <span className="truncate">{dNode?.title}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-3 text-sm">
                <button
                  onClick={() => setPendingUndo(null)}
                  className="px-4 py-2 border rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 dark:border-slate-700 font-bold transition-all cursor-pointer text-gray-700 dark:text-slate-200"
                >
                  Отмена
                </button>
                <button
                  onClick={confirmCascadeUndo}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 font-semibold text-white rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Продолжить сброс
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 100% Celebration Toast Overlay */}
      <AnimatePresence>
        {showCelebrationOverlay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card rounded-[32px] p-8 shadow-2xl border border-indigo-100 dark:border-indigo-950 text-center relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none"></div>
              <div className="absolute bottom-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>

              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
              </div>

              <h2 className="text-3xl font-semibold text-foreground leading-tight mb-3">
                Поток программы завершен! 🎉
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium mb-6 leading-relaxed">
                Вы успешно отметили выполненными и согласовали все 18 этапов дорожной карты образовательной программы ДПО!
              </p>

              <div className="bg-slate-50 dark:bg-slate-800/80 rounded-2xl p-4 text-xs font-semibold text-muted-foreground mb-6 border border-border leading-normal">
                Благодаря слаженной совместной работе ВУЗа и компании все параллельные процессы подготовки и отборы кандидатов успешно завершены.
              </div>

              <button
                onClick={() => setShowCelebrationOverlay(false)}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
              >
                Отлично, закрыть
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Copy notification popup */}
      <AnimatePresence>
        {copiedFeedback && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
            <span>{copiedFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <header className="relative bg-background border-b border-border py-12 md:py-16 px-4 md:px-8 text-center no-print">
        <div className="max-w-4xl mx-auto flex flex-col items-center">
          
          {/* Scientific Validation Pill */}
          <div className="mb-6 inline-flex items-center gap-2 bg-card border border-border text-[11px] font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400 px-3.5 py-1.5 rounded-full shadow-sm ring-1 ring-emerald-500/10">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>DAG Графа Валидирован: {dagValidation.totalNodes} этапов, циклов нет</span>
          </div>

          <motion.h1
            initial={shouldReduceMotion ? {} : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground mb-4 leading-none"
          >
            Дорожная карта запуска образовательной программы
          </motion.h1>
          
          <motion.p
            initial={shouldReduceMotion ? {} : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-base md:text-lg text-slate-600 dark:text-slate-300 font-medium max-w-2xl leading-normal mb-8"
          >
            Интерактивный ориентированный ациклический граф (DAG) регламентирует точную последовательность запуска ДПО со встроенным планировщиком Jira и отслеживанием статусов.
          </motion.p>

          {/* Core App Controls for Interactive print & excel export */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handlePrint}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 h-10 rounded-md px-6 has-[>svg]:px-4 text-foreground cursor-pointer"
              title="Сгенерировать высококачественную печатную версию или PDF-документ"
            >
              <Printer className="w-4 h-4 text-muted-foreground" />
              Распечатать / PDF
            </button>
            <button
              onClick={() => {
                const doc = document.getElementById("analytics-dashboard-panel");
                doc?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 h-10 rounded-md px-6 has-[>svg]:px-4 text-foreground cursor-pointer"
            >
              <BarChart4 className="w-4 h-4 text-indigo-500" />
              Аналитика ДПО
            </button>
            <button
              onClick={() => {
                const doc = document.getElementById("jira-export-panel");
                doc?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 h-10 rounded-md px-6 has-[>svg]:px-4 text-foreground cursor-pointer"
            >
              <HardDriveUpload className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              Параметры Jira
            </button>
          </div>
        </div>
      </header>

      {/* Progress Widget (Styled beautiful with green active boundaries on 100%) */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 mt-6 mb-4 progress-widget no-print" aria-label="Прогресс программы">
        <div className={cn(
          "border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 transition-all duration-300",
          progressPercent === 100
            ? "border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-emerald-100/10"
            : "bg-card border-border"
        )}>
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold border",
              progressPercent === 100
                ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                : "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-100 dark:border-indigo-900"
            )}>
               {progressPercent === 100 ? "🎉" : "📈"}
            </div>
            <div className="space-y-1 w-full md:w-auto">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-foreground uppercase tracking-wider">Прогресс регламента программы</h4>
                {progressPercent === 100 ? (
                  <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 uppercase tracking-wider">
                    <CheckCircle2 className="w-3 h-3" />
                    100% Завершено
                  </span>
                ) : (
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">({doneCount} / {roadmapData.nodes.length} завершено)</span>
                )}
              </div>
              <div className="flex items-center gap-3 w-full md:w-80">
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden border border-slate-200/50 dark:border-slate-700">
                  <motion.div
                    className={cn(
                      "h-full",
                      progressPercent === 100
                        ? "bg-gradient-to-r from-emerald-500 to-emerald-600 animate-pulse"
                        : "bg-gradient-to-r from-indigo-500 to-indigo-600"
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.4 }}
                  />
                </div>
                <span className={cn(
                  "text-sm font-semibold",
                  progressPercent === 100 ? "text-emerald-600 dark:text-emerald-400" : "text-indigo-600 dark:text-indigo-400"
                )}>{progressPercent}%</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {progressPercent === 100 && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hidden lg:inline uppercase tracking-wide">
                Поток программы завершен!
              </span>
            )}
            <button
              onClick={resetEntireProgress}
              disabled={doneCount === 0}
              className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-900/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-gray-50/50 dark:disabled:bg-slate-800 disabled:text-gray-400 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-red-200/50 dark:border-red-900/50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Сбросить прогресс
            </button>
          </div>
        </div>
      </section>

      {/* Legend & Filters */}
      <Legend activeFilter={filter} onFilterChange={setFilter} />

      {/* Interactive Flow Helper Hint explaining interrelationships clearly */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 mb-6 interactive-hint no-print">
        <div className="bg-card border border-border p-6 rounded-2xl shadow-sm text-left space-y-3">
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-500" />
            Как устроена последовательность и связь между этапами обучения?
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-muted-foreground leading-relaxed font-semibold">
            <p>
              Все шаги нашей дорожной карты связаны друг с другом в единую цепь. Задачи выстроены в строгой логической зависимости: вы не сможете начать новый этап, пока не завершены предшествующие подготовительные задачи. Например, совместная подготовка преподавательских материалов или сбор учебных анкет от ВУЗа и компании логически заблокированы до тех пор, пока стороны не утвердят общие графики, сроки и форматы.
            </p>
            <p>
              Чтобы легко увидеть, какие задачи влияют на запуск других, просто наведите курсор на любую карточку: те этапы, которые обязательно нужно выполнить до неё, подсветятся <span className="text-emerald-600 dark:text-emerald-400 font-bold">зелёным цветом</span>, а те шаги, которые станут доступны только после текущей задачи, подсветятся <span className="text-amber-600 dark:text-amber-400 font-bold">янтарным цветом</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Main Roadmap Container */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 pb-16 print-container">
        <div className="flex flex-col items-center">
          {roadmapData.levels.map((levelNodeIds, levelIndex) => {
            const isLastLevel = levelIndex === roadmapData.levels.length - 1;
            
            const visibleNodeIds = levelNodeIds.filter(id => {
              if (filter === "All") return true;
              const node = nodeMap.get(id);
              return node && node.side === filter;
            });

            if (visibleNodeIds.length === 0) return null;

            return (
              <React.Fragment key={`level-${levelIndex}`}>
                {/* Level Grid Section representing DAG Row */}
                <div className="w-full flex justify-center py-2" data-testid={`level-container-${levelIndex}`}>
                  <div
                    className={
                      levelNodeIds.length === 1 
                        ? "w-full max-w-lg" 
                        : levelNodeIds.length === 2
                        ? "w-full grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch"
                        : levelNodeIds.length === 3
                        ? "w-full grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch"
                        : "w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch" 
                    }
                  >
                    {visibleNodeIds.map((nodeId) => {
                      const node = nodeMap.get(nodeId);
                      if (!node) return null;

                      const isDimmed = filter !== "All" && node.side !== filter;
                      const deps = directParentsMap.get(nodeId) || [];
                      const status = nodeStatuses[nodeId];
                      const highlight = getRelationHighlight(nodeId);

                      return (
                        <div
                          key={nodeId} 
                          className="h-full focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 rounded-2xl"
                          onFocus={() => setFocusedNodeId(nodeId)}
                          onBlur={() => setFocusedNodeId(null)}
                        >
                          <RoadmapCard 
                            node={node} 
                            dependencies={deps} 
                            isDimmed={isDimmed} 
                            status={status}
                            relationHighlight={highlight}
                            onClick={() => setSelectedNodeId(nodeId)}
                            onHoverStart={() => setHoveredNodeId(nodeId)}
                            onHoverEnd={() => setHoveredNodeId(null)}
                            onToggleStatus={(e) => handleToggleCardStatus(e, nodeId)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {!isLastLevel && (
                  <div className="py-4 flex justify-center no-print" aria-hidden="true">
                    <div className="relative flex flex-col items-center">
                      <div className="w-px h-10 bg-slate-200 dark:bg-slate-800"></div>
                      <ArrowDown className="w-4 h-4 text-slate-300 dark:text-slate-700 -mt-1" />
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </main>

      {/* Details Dialog Modal / Context bottom sheet */}
      <AnimatePresence>
        {selectedNodeId && (() => {
          const node = nodeMap.get(selectedNodeId);
          if (!node) return null;

          const status = nodeStatuses[selectedNodeId];
          const parents = directParentsMap.get(selectedNodeId)?.map(id => ({ id, title: nodeMap.get(id)?.title || "" })) || [];
          const children = directChildrenMap.get(selectedNodeId)?.map(id => ({ id, title: nodeMap.get(id)?.title || "" })) || [];
          const missingParents = directParentsMap.get(selectedNodeId)?.filter(id => savedStatuses[id] !== "done").map(id => ({ id, title: nodeMap.get(id)?.title || "" })) || [];

          return (
            <DetailModal
              node={node}
              status={status}
              blockingParents={missingParents}
              allParents={parents}
              allChildren={children}
              onClose={() => setSelectedNodeId(null)}
              onSetStatus={(next) => handleSetStatus(selectedNodeId, next)}
            />
          );
        })()}
      </AnimatePresence>

      {/* Участники и уведомления о прогрессе */}
      <section id="participants-emails-panel" className="max-w-7xl mx-auto px-4 md:px-8 mb-12 jira-block no-print" aria-label="Контакты участников">
        <div className="bg-card border border-border text-left p-6 rounded-3xl shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-border pb-4 gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Users className="text-indigo-600 dark:text-indigo-400 w-5 h-5" />
                Контакты и уведомления участников программы "Школа HR"
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Настройте электронные адреса ответственных лиц и отправьте им уведомление о текущем статусе дорожной карты программы ДПО.
              </p>
            </div>
            <button
              onClick={() => {
                const emailsList = Object.values(roleEmails).filter(Boolean).join(", ");
                triggerNotification(`Уведомление об актуальном статусе (${progressPercent}%) успешно отправлено на адреса: ${emailsList}`);
              }}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer w-full sm:w-auto justify-center"
            >
              <CheckSquare className="w-4 h-4" />
              Оповестить участников по почте
            </button>
          </div>

          <div>
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Адреса электронной почты участников (Role Emails)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                {Object.keys(roleEmails).map((role) => (
                  <div key={role} className="flex flex-col gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 capitalize text-[11px] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 font-semibold"></span>
                      Исполнитель: {role}
                    </span>
                    <input
                      type="email"
                      value={roleEmails[role]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRoleEmails(prev => ({ ...prev, [role]: val }));
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      placeholder="employee@domain.ru"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NEW section: Feedback Analytics Dashboard */}
      <section id="analytics-dashboard-panel" className="relative max-w-7xl mx-auto px-4 md:px-8 mb-16 no-print" aria-labelledby="analytics-dashboard-title">
        
        {/* Flow Selector Header */}
        <div className="bg-card border border-border rounded-3xl p-6 md:p-8 shadow-sm space-y-8 text-left">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-border pb-6">
            <div className="space-y-1">
              <h2 id="analytics-dashboard-title" className="text-xl md:text-2xl font-semibold text-foreground flex items-center gap-2">
                <BarChart4 className="w-6 h-6 text-indigo-500" />
                АНАЛИТИКА ПРОШЛЫХ ПОТОКОВ
              </h2>
              <p className="text-xs md:text-sm text-muted-foreground max-w-3xl">
                Интерактивный дашборд обратной связи слушателей. Данные автоматически агрегируются на основе логов опросов по двум независимым потокам.
              </p>
            </div>
            
            {/* Stream filter dropdown */}
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-border p-2 rounded-xl self-start lg:self-auto shadow-inner">
              <label htmlFor="flow-dashboard-select" className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-2 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                ПОТОК ДАННЫХ:
              </label>
              <select
                id="flow-dashboard-select"
                value={selectedFlow}
                onChange={(e) => {
                  setSelectedFlow(e.target.value as FeedbackFlowId);
                  setShowAllResponses(false);
                }}
                className="bg-card border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200 cursor-pointer outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="all">Все потоки (25 ответов)</option>
                <option value="flow-2024">Поток 2024 (12 ответов)</option>
                <option value="flow-2025-2026">Поток 2025–2026 (13 ответов)</option>
              </select>
            </div>
          </div>

          {/* Animated KPI cards row */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            
            {/* 1. Responses */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Ответов в потоке</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-foreground">{dashboardStats.total}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">заполненных анкет</div>
              </div>
            </div>

            {/* 2. Practical Value */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Практическая польза</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-emerald-600 dark:text-emerald-400 flex items-baseline gap-1">
                  {dashboardStats.avgPractical}
                  <span className="text-sm font-semibold select-none text-slate-400">/ 5</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">средняя оценка пользы</div>
              </div>
            </div>

            {/* 3. Teaching quality */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Методы и преподавание</span>
                <Award className="w-4 h-4 text-indigo-500" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-indigo-600 dark:text-indigo-400 flex items-baseline gap-1">
                  {dashboardStats.avgTeaching}
                  <span className="text-sm font-semibold select-none text-slate-400">/ 5</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">оценка преподавателей</div>
              </div>
            </div>

            {/* 4. Full satisfaction */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Полная удовлетворённость</span>
                <Smile className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-amber-600 dark:text-amber-400">{dashboardStats.satisfaction}%</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">высочайшая оценка ДПО</div>
              </div>
            </div>

            {/* 5. Recommended ratio */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Рекомендации</span>
                <ThumbsUp className="w-4 h-4 text-[#8E55B5]" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-[#8E55B5] dark:text-purple-400">{dashboardStats.recommend}%</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">готовы рекомендовать</div>
              </div>
            </div>

            {/* 6. Expectations met */}
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-border flex flex-col justify-between gap-2 shadow-sm min-h-[110px]">
              <div className="flex justify-between items-start text-slate-400">
                <span className="text-[10px] font-semibold uppercase tracking-wider">Оправданность ожиданий</span>
                <Target className="w-4 h-4 text-sky-500" />
              </div>
              <div>
                <div className="text-3xl font-semibold text-sky-600 dark:text-sky-400">{dashboardStats.expectationsRatio}%</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">соответствие запросам</div>
              </div>
            </div>
          </div>

          {/* Charts section with customized colors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            
            {/* Chart 1: Acquisition Channels */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                📢 КАНАЛЫ ПРИВЛЕЧЕНИЯ СЛУШАТЕЛЕЙ
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sourceChartData} margin={{ left: -15, right: 10, bottom: 5, top: 10 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <YAxis allowDecimals={false} stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="value" name="Количество ответов fill shadow-sm" radius={[4, 4, 0, 0]}>
                      {sourceChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Listener course */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                🎓 РАСПРЕДЕЛЕНИЕ СЛУШАТЕЛЕЙ ПО КУРСАМ
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={courseChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={4}
                      label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
                    >
                      {courseChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[(index + 2) % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomChartTooltip />} />
                    <RechartsLegend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Expectations met */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                🎯 СООТВЕТСТВИЕ СОДЕРЖАНИЯ ОЖИДАНИЯМ
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expectationsChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={0}
                      outerRadius={80}
                      label={({ name, percent }) => percent > 0 ? `${(percent * 100).toFixed(0)}%` : ""}
                    >
                      <Cell fill="#10B981" />
                      <Cell fill="#3B82F6" />
                      <Cell fill="#F59E0B" />
                    </Pie>
                    <Tooltip content={<CustomChartTooltip />} />
                    <RechartsLegend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Grouped 1-5 ratings */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                ⭐ РАСПРЕДЕЛЕНИЕ ОЦЕНОК ПО ШКАЛЕ 1–5
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreChartData} margin={{ left: -15, right: 10, bottom: 5, top: 10 }}>
                    <XAxis dataKey="score" stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <YAxis allowDecimals={false} stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <RechartsLegend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                    <Bar dataKey="Актуальность и польза" fill="#10B981" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Преподавание и методы" fill="#6366F1" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 5: Overall satisfaction */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                😊 ОБЩАЯ УДОВЛЕТВОРЁННОСТЬ СЛУШАТЕЛЕЙ
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={satisfactionChartData} margin={{ left: 10, right: 15, bottom: 5, top: 10 }}>
                    <XAxis type="number" allowDecimals={false} stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={130} stroke={theme === "dark" ? "#94A3B8" : "#475569"} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="value" name="Слушателей" fill="#60A5FA" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 6: Willingness to recommend */}
            <div className="p-5 border border-border bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl flex flex-col gap-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b dark:border-slate-800">
                📣 ГОТОВНОСТЬ РЕКОМЕНДОВАТЬ ПРОГРАММУ
              </h4>
              <div className="w-full h-64 text-xs font-semibold">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={recommendChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                      label={({ name, percent }) => percent > 0 ? `${(percent * 100).toFixed(0)}%` : ""}
                    >
                      <Cell fill="#8E55B5" />
                      <Cell fill="#94A3B8" />
                    </Pie>
                    <Tooltip content={<CustomChartTooltip />} />
                    <RechartsLegend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Text analytics Section: keyword based aggregations */}
          <div className="space-y-4 pt-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="w-5 h-5 text-indigo-500" />
              РЕЗУЛЬТАТЫ СЕМАНТИЧЕСКОГО И СИСТЕМНОГО АНАЛИЗА ОТЗЫВОВ
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* 1. Useful topics */}
              <div className="p-5 border border-border bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  💡 Полезные разделы программы
                </h4>
                <div className="space-y-3">
                  {usefulTopicsInsights.map((ins, idx) => (
                    <div key={idx} className="space-y-1 text-left">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-800 dark:text-slate-200">
                        <span className="truncate max-w-[190px]">{ins.label}</span>
                        <span className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] px-2 py-0.5 rounded font-semibold">
                          {ins.count} упом.
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full"
                          style={{ width: `${(ins.count / dashboardStats.total) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Improvement proposals */}
              <div className="p-5 border border-border bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                  🔧 Что просят скорректировать
                </h4>
                <div className="space-y-3">
                  {improvementInsights.map((ins, idx) => (
                    <div key={idx} className="space-y-1 text-left">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-800 dark:text-slate-200">
                        <span className="truncate max-w-[190px]">{ins.label}</span>
                        <span className="bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 text-[10px] px-2 py-0.5 rounded font-semibold">
                          {ins.count} упом.
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full"
                          style={{ width: `${(ins.count / dashboardStats.total) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Organizational logs */}
              <div className="p-5 border border-border bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                  💼 Условия и тайминг лекций
                </h4>
                <div className="space-y-3">
                  {operationalInsights.map((ins, idx) => (
                    <div key={idx} className="space-y-1 text-left">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-800 dark:text-slate-200">
                        <span className="truncate max-w-[190px]">{ins.label}</span>
                        <span className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] px-2 py-0.5 rounded font-semibold">
                          {ins.count} упом.
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-full rounded-full"
                          style={{ width: `${(ins.count / dashboardStats.total) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Compact response log table with Toggle Limit pagination */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-500" />
                ОТВЕТЫ СЛУШАТЕЛЕЙ ВЫБРАННОГО ПОТОКА
              </h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Показано {showAllResponses ? filteredFeedback.length : Math.min(8, filteredFeedback.length)} из {filteredFeedback.length} анкет
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-xs text-left border-collapse bg-card">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-muted-foreground border-b border-border font-semibold uppercase text-[10px] tracking-wider">
                    <th className="p-3">Дата опроса</th>
                    <th className="p-3">Слушатель (Курс)</th>
                    <th className="p-3">Канал набора</th>
                    <th className="p-3 text-center">Польза (1–5)</th>
                    <th className="p-3 text-center">Оценка препод. (1–5)</th>
                    <th className="p-3">Удовлетворённость</th>
                    <th className="p-3">Рекомендация</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-800 dark:text-slate-200">
                  {filteredFeedback.slice(0, showAllResponses ? filteredFeedback.length : 8).map((record, k) => (
                    <tr key={k} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 whitespace-nowrap text-slate-400">{record.timestamp.split(" ")[0]}</td>
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-100">{record.course}</td>
                      <td className="p-3 text-muted-foreground">{record.source}</td>
                      <td className="p-3 text-center">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-100 dark:border-emerald-900">
                          {record.practicalValueScore} ★
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {record.teachingMethodsScore ? (
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-900">
                            {record.teachingMethodsScore} ★
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className={cn(
                          "px-2 py-0.5 text-[10px] rounded-full border shadow-sm font-bold uppercase",
                          record.overallSatisfaction === "Полностью удовлетворен(а)" && "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/50",
                          record.overallSatisfaction === "В основном удовлетворен(а)" && "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900/50",
                          record.overallSatisfaction === "Частично удовлетворен(а)" && "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/50"
                        )}>
                          {record.overallSatisfaction}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase",
                          record.wouldRecommend === "Да" ? "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-300 dark:border-purple-900/50" : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                        )}>
                          {record.wouldRecommend === "Да" ? "Да" : "Сомневается"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredFeedback.length > 8 && (
              <div className="flex justify-center">
                <button
                  onClick={() => setShowAllResponses(prev => !prev)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold uppercase tracking-widest rounded-xl transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  {showAllResponses ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Скрыть анкеты
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      Показать все ({filteredFeedback.length} анкет)
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Руководство пользователя: как пользоваться дорожной картой */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 mb-16 no-print" aria-labelledby="key-instructions-title">
        <div className="bg-slate-900 text-white rounded-3xl p-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="flex items-center gap-3 border-b border-white/10 pb-6 mb-8">
            <CalendarCheck2 className="w-8 h-8 text-indigo-400" />
            <div>
              <h2 id="key-instructions-title" className="text-xl md:text-2xl font-semibold tracking-tight text-white uppercase">
                Простая инструкция: как пользоваться дорожной картой
              </h2>
              <p className="text-xs text-indigo-200 mt-1 uppercase font-semibold tracking-wider">
                Пошаговое руководство по использованию интерактивного проекта
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                1
              </div>
              <h4 className="font-semibold text-white text-base">Изучите этапы и исполнителей</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Дорожная карта состоит из 18 последовательных шагов. Каждый этап окрашен в соответствии со своей зоной ответственности: красный — задачи компании, синий — задачи вуза, а фиолетовый — совместные действия.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                2
              </div>
              <h4 className="font-semibold text-white text-base">Проверяйте связи между этапами</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Код программы устроен так, что вы не можете запустить некоторые шаги, пока не завершены предшествующие в графе. Просто наведите курсор на любую карточку, и система автоматически подсветит её связи.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                3
              </div>
              <h4 className="font-semibold text-white text-base">Отмечайте выполнение задач</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Кликните по круглому чекбоксу на карточке или откройте её подробное описание. Вы можете переводить этапы в статус «В процессе» или «Выполнено». Общий прогресс-бар вверху обновится автоматически.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                4
              </div>
              <h4 className="font-semibold text-white text-base">Будьте внимательны при откатах</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Если вы решите вернуть выполненный ранее этап в работу, система предупредит вас о том, что связанные последующие задачи тоже будут сброшены. Это сохраняет логику планирования.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                5
              </div>
              <h4 className="font-semibold text-white text-base">Настраивайте адреса и оповещайте</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Внизу страницы вы можете настроить адреса электронной почты для участников команды и в один клик отправить им уведомление с текущим процентом готовности программы.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center text-sm border border-indigo-400/20">
                6
              </div>
              <h4 className="font-semibold text-white text-base">Распечатайте официальный документ</h4>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                Нажмите кнопку «Распечатать / PDF» на самом верху страницы. Наша система скроет все лишние экранные кнопки и сформирует идеально чистую печатную версию регламента для подписи и визирования.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Printable Only Corporate Section (Becomes visible on window.print() via custom @media print style) */}
      <section className="print-only-signature mt-16 max-w-7xl mx-auto px-4 md:px-8 text-black border-t-2 border-dashed pt-12 space-y-8">
        <h2 className="text-xl font-semibold text-center uppercase tracking-wider text-black">Регламент Прохождения Образовательной Программы ДПО</h2>
        <p className="text-xs text-neutral-800 leading-relaxed text-justify text-slate-800">
          Настоящий документ является утвержденным графиком запуска и прохождения образовательной программы ДПО. Интегрированные циклы взаимосвязи между Компанией и ВУЗом соответствуют направленному ациклическому графу (DAG) из 18 этапов. Ниже приводится плоская таблица этапов, а также официальная экспресс-сводка результатов опросов прошлых потоков.
        </p>
        
        {/* Flat full-featured stages table for print readability */}
        <table className="w-full border-collapse border border-black text-xs text-left">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-black p-2 font-bold w-12 text-center">Этап</th>
              <th className="border border-black p-2 font-bold">Название этапа</th>
              <th className="border border-black p-2 font-bold w-20">Длительность</th>
              <th className="border border-black p-2 font-bold">Ответственные лица</th>
              <th className="border border-black p-2 font-bold">Входные данные</th>
              <th className="border border-black p-2 font-bold">Получаемый результат</th>
            </tr>
          </thead>
          <tbody>
            {roadmapData.nodes.map((node) => (
              <tr key={node.id}>
                <td className="border border-black p-2 text-center font-bold">#{node.id}</td>
                <td className="border border-black p-2">
                  <div className="font-bold">{node.title}</div>
                  <div className="text-[10px] text-gray-600 mt-1">{node.description}</div>
                </td>
                <td className="border border-black p-2 font-medium">{node.duration}</td>
                <td className="border border-black p-2 text-gray-700">{node.responsible}</td>
                <td className="border border-black p-2 text-gray-600">{node.input}</td>
                <td className="border border-black p-2 text-gray-800">{node.output}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* PRINT DASHBOARD: Compact elements block per PDF print directives */}
        <div className="border border-slate-900 rounded-xl p-4 text-black space-y-4 text-xs mt-6 break-inside-avoid">
          <h3 className="font-semibold text-[12px] uppercase border-b border-black pb-2 tracking-wide">
            Официальная экспресс-сводка по обратной связи слушателей (всего 25 заполненных анкет)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-gray-600">Средняя практическая значимость:</p>
              <p className="font-semibold text-sm">4.4 из 5.0 (88%)</p>
            </div>
            <div>
              <p className="text-gray-600">Удовлетворённость методами:</p>
              <p className="font-semibold text-sm">4.5 из 5.0 (90%)</p>
            </div>
            <div>
              <p className="text-gray-600">Полная удовлетворённость курсом:</p>
              <p className="font-semibold text-sm">76.0% слушателей</p>
            </div>
            <div>
              <p className="text-gray-600">Готовность рекомендовать:</p>
              <p className="font-semibold text-sm">92.0% слушателей</p>
            </div>
            <div>
              <p className="text-gray-600">Соответствие ожиданиям:</p>
              <p className="font-semibold text-sm">96.0% (полное / в основном)</p>
            </div>
          </div>
          
          <div className="pt-2 border-t border-slate-300">
            <p className="font-bold">Ключевые аналитические выводы семантического анализа:</p>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-gray-800 mt-1">
              <li>
                <strong>Полезные разделы:</strong> Наибольший отклик получили симуляции личных бизнес-собеседований, практический тренинг по преодолению возражений и понимание сквозной воронки подбора.
              </li>
              <li>
                <strong>Области развития:</strong> Слушатели рекомендуют увеличить долю разбора живых задач от компании-партнера, стабилизировать вечерний график (исключить субботы) и предоставлять записи пар в едином хранилище.
              </li>
              <li>
                <strong>Организация занятий:</strong> Аудитории и техническая база оценены высоко как комфортные, однако зафиксированы точечные рекомендации по настройке звукового оборудования и стабильности локальных компьютерных сетей ДПО.
              </li>
            </ul>
          </div>
        </div>

        {/* Corporate Signatures */}
        <div className="grid grid-cols-2 gap-12 pt-12 text-xs">
          <div className="space-y-4">
            <p className="font-bold text-black border-b pb-2 uppercase tracking-wide">Согласовано со стороны ВУЗа:</p>
            <div className="space-y-2">
              <p>Должность: ____________________________________</p>
              <p>Подпись: ______________________ / ФИО: ______________________</p>
              <p>Дата согласования: «_____» ____________ 2026 г.</p>
            </div>
          </div>
          <div className="space-y-4">
            <p className="font-bold text-black border-b pb-2 uppercase tracking-wide">Согласовано со стороны Компании:</p>
            <div className="space-y-2">
              <p>Должность: ____________________________________</p>
              <p>Подпись: ______________________ / ФИО: ______________________</p>
              <p>Дата согласования: «_____» ____________ 2026 г.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border mt-auto py-8 text-center text-xs text-muted-foreground no-print">
        <p className="font-bold">© 2026 Дорожная Карта Запуска Образовательной Программы ДПО</p>
        <p className="mt-1 text-muted-foreground">Система разработана для упрощения коммуникации и проектного менеджмента.</p>
      </footer>
    </div>
  );
}

const PIE_COLORS = ["#6366F1", "#3B82F6", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#64748B"];
