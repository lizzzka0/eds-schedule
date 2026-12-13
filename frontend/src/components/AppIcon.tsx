import {
  House,
  CalendarDays,
  CalendarRange,
  LibraryBig,
  Archive,
  Building2,
  BookOpen,
  GraduationCap,
  UsersRound,
  UserRound,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Save,
  X,
  Search,
  ListFilter,
  LogOut,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleMinus,
  CircleAlert,
  Info,
  Download,
  Settings,
  Eye,
  EyeOff,
  Clock,
  List,
  Table,
  Menu,
  Accessibility,
  LoaderCircle,
  Copy,
  Check,
  Layers,
} from 'lucide-react';

import './AppIcon.css';

// ==========================================
// Коллекция иконок приложения
// ==========================================

const ICONS = {
  home: House,
  schedule: CalendarDays,
  academicPeriods: CalendarRange,
  catalogs: LibraryBig,
  archive: Archive,
  classrooms: Building2,
  disciplines: BookOpen,
  teachers: GraduationCap,
  groups: UsersRound,
  user: UserRound,
  add: Plus,
  edit: Pencil,
  delete: Trash2,
  refresh: RefreshCw,
  save: Save,
  cancel: X,
  search: Search,
  filter: ListFilter,
  logout: LogOut,
  back: ArrowLeft,
  forward: ArrowRight,
  previous: ChevronLeft,
  next: ChevronRight,
  active: CircleCheck,
  inactive: CircleMinus,
  warning: CircleAlert,
  info: Info,
  download: Download,
  settings: Settings,
  show: Eye,
  hide: EyeOff,
  time: Clock,
  list: List,
  table: Table,
  menu: Menu,
  accessibility: Accessibility,
  loading: LoaderCircle,
  copy: Copy,
  check: Check,
  total: Layers,
} as const;

// ==========================================
// Типы и свойства компонента
// ==========================================

export type AppIconName = keyof typeof ICONS;

interface AppIconProps {
  readonly name: AppIconName;

  readonly size?: number;

  readonly strokeWidth?: number;

  readonly className?: string;
}

// ==========================================
// Универсальный компонент иконки
// ==========================================

export function AppIcon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className = '',
}: AppIconProps) {
  const Icon = ICONS[name];

  const classes = [
    'app-icon',
    name === 'loading'
      ? 'app-icon--loading'
      : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      className={classes}
      aria-hidden="true"
      focusable="false"
    />
  );
}