/**
 * Solid icon components backed by `@azurekiln/webui`'s CSS mask pack.
 *
 * Every component renders the exact same DOM node the design system documents:
 *
 *   <i class="ak-ico ak-ico-search" aria-hidden="true"></i>
 *
 * with `--ak-ico-size` carrying the requested pixel size. The import names
 * below mirror the Lucide vocabulary the panel was written against, so call
 * sites keep reading `import { Search } from "@/ui/ak-icons"` while the
 * rendered glyph is the official `.ak-ico` mask (zero SVG runtime, no
 * `lucide-vue-next` dependency).
 */
import { defineComponent, h, type Component, type PropType } from "vue";
import lucideMap from "@azurekiln/webui/lucide-map.json";

type IconAttrs = Record<string, unknown>;

/**
 * Build a solid icon component for a `lucide-map.json` style slug.
 *
 * - `size` maps to the `--ak-ico-size` custom property (`number` -> px).
 * - `strokeWidth` is accepted and ignored (kept for call-site compatibility
 *   with the former Lucide API; the mask glyphs are solid, not strokes).
 * - `color` sets the inherited `currentColor` via an inline `color` style.
 * - A `spin` class in `class` also adds `ak-spin` so the shared spin
 *   animation keeps working for both the host stylesheet and the icon pack.
 */
export function createAkIcon(slug: string): Component {
  const Icon = defineComponent({
    name: "AkIcon",
    inheritAttrs: false,
    props: {
      size: { type: [Number, String] as PropType<number | string>, default: undefined },
      strokeWidth: {
        type: [Number, String] as PropType<number | string>,
        default: undefined,
      },
      color: { type: String, default: undefined },
    },
    setup(props, { attrs }) {
      return () => {
        const extra = attrs as IconAttrs;
        const classes = ["ak-ico", `ak-ico-${slug}`, extra.class];
        if (hasSpinClass(extra.class)) classes.push("ak-spin");

        const size = props.size;
        const px = size == null
          ? undefined
          : typeof size === "number"
            ? `${size}px`
            : String(size);
        const style: Array<Record<string, string> | undefined> = [
          px != null
            ? // The inline box keeps the requested size even where a host rule
              // (`.icon`, `.pill .icon`) also pins a width on the node.
              { "--ak-ico-size": px, width: px, height: px }
            : undefined,
          props.color ? { color: props.color } : undefined,
          extra.style as Record<string, string> | undefined,
        ];

        return h("i", {
          ...extra,
          class: classes,
          style,
          "aria-hidden": extra["aria-hidden"] ?? "true",
        });
      };
    },
  });
  return Icon;
}

function hasSpinClass(value: unknown): boolean {
  if (typeof value === "string") return value.split(/\s+/).includes("spin");
  if (Array.isArray(value)) return value.some(hasSpinClass);
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).some(
      ([key, on]) => on && key === "spin",
    );
  }
  return false;
}

const map = lucideMap as Record<string, string>;

/** Every mapped Lucide name -> its official `.ak-ico` component. */
export const AK_ICONS: Record<string, Component> = Object.fromEntries(
  Object.entries(map).map(([name, slug]) => [name, createAkIcon(slug)]),
);

/**
 * `AlertTriangle` is the only Lucide name the panel imported that is not in
 * `lucide-map.json`; it is the same warning triangle as `TriangleAlert`.
 */
export const AlertTriangle = AK_ICONS.TriangleAlert;

// Named exports for every mapped Lucide name (kebab/camel names are all valid
// ES export identifiers here; the map only uses PascalCase).
export const Activity = AK_ICONS.Activity;
export const ArrowDown = AK_ICONS.ArrowDown;
export const ArrowLeft = AK_ICONS.ArrowLeft;
export const ArrowLeftRight = AK_ICONS.ArrowLeftRight;
export const ArrowUp = AK_ICONS.ArrowUp;
export const Ban = AK_ICONS.Ban;
export const BarChart3 = AK_ICONS.BarChart3;
export const Bell = AK_ICONS.Bell;
export const Boxes = AK_ICONS.Boxes;
export const Braces = AK_ICONS.Braces;
export const Calendar = AK_ICONS.Calendar;
export const CalendarClock = AK_ICONS.CalendarClock;
export const Check = AK_ICONS.Check;
export const CheckCircle = AK_ICONS.CheckCircle;
export const CheckCircle2 = AK_ICONS.CheckCircle2;
export const ChevronDown = AK_ICONS.ChevronDown;
export const ChevronLeft = AK_ICONS.ChevronLeft;
export const ChevronRight = AK_ICONS.ChevronRight;
export const ChevronsUpDown = AK_ICONS.ChevronsUpDown;
export const ChevronUp = AK_ICONS.ChevronUp;
export const Circle = AK_ICONS.Circle;
export const CircleAlert = AK_ICONS.CircleAlert;
export const CircleHelp = AK_ICONS.CircleHelp;
export const CircleSlash = AK_ICONS.CircleSlash;
export const Clock = AK_ICONS.Clock;
export const Code = AK_ICONS.Code;
export const Container = AK_ICONS.Container;
export const Copy = AK_ICONS.Copy;
export const Cpu = AK_ICONS.Cpu;
export const Database = AK_ICONS.Database;
export const Download = AK_ICONS.Download;
export const ExternalLink = AK_ICONS.ExternalLink;
export const Eye = AK_ICONS.Eye;
export const EyeOff = AK_ICONS.EyeOff;
export const FileCog = AK_ICONS.FileCog;
export const FilePen = AK_ICONS.FilePen;
export const FileText = AK_ICONS.FileText;
export const Filter = AK_ICONS.Filter;
export const Fingerprint = AK_ICONS.Fingerprint;
export const Folder = AK_ICONS.Folder;
export const Gauge = AK_ICONS.Gauge;
export const Gift = AK_ICONS.Gift;
export const GitBranch = AK_ICONS.GitBranch;
export const Github = AK_ICONS.Github;
export const Globe = AK_ICONS.Globe;
export const Hammer = AK_ICONS.Hammer;
export const HardDrive = AK_ICONS.HardDrive;
export const HelpCircle = AK_ICONS.HelpCircle;
export const History = AK_ICONS.History;
export const Image = AK_ICONS.Image;
export const Info = AK_ICONS.Info;
export const Key = AK_ICONS.Key;
export const KeyRound = AK_ICONS.KeyRound;
export const Layers = AK_ICONS.Layers;
export const LayoutDashboard = AK_ICONS.LayoutDashboard;
export const LayoutGrid = AK_ICONS.LayoutGrid;
export const LayoutTemplate = AK_ICONS.LayoutTemplate;
export const Link2 = AK_ICONS.Link2;
export const List = AK_ICONS.List;
export const ListOrdered = AK_ICONS.ListOrdered;
export const ListTodo = AK_ICONS.ListTodo;
export const Loader2 = AK_ICONS.Loader2;
export const Lock = AK_ICONS.Lock;
export const LogIn = AK_ICONS.LogIn;
export const LogOut = AK_ICONS.LogOut;
export const Mail = AK_ICONS.Mail;
export const MemoryStick = AK_ICONS.MemoryStick;
export const Menu = AK_ICONS.Menu;
export const MinusCircle = AK_ICONS.MinusCircle;
export const Monitor = AK_ICONS.Monitor;
export const Moon = AK_ICONS.Moon;
export const MoreHorizontal = AK_ICONS.MoreHorizontal;
export const Network = AK_ICONS.Network;
export const PanelLeftClose = AK_ICONS.PanelLeftClose;
export const PanelLeftOpen = AK_ICONS.PanelLeftOpen;
export const Pause = AK_ICONS.Pause;
export const Pencil = AK_ICONS.Pencil;
export const Phone = AK_ICONS.Phone;
export const Play = AK_ICONS.Play;
export const PlayCircle = AK_ICONS.PlayCircle;
export const Plus = AK_ICONS.Plus;
export const PlusCircle = AK_ICONS.PlusCircle;
export const QrCode = AK_ICONS.QrCode;
export const RefreshCcw = AK_ICONS.RefreshCcw;
export const RefreshCw = AK_ICONS.RefreshCw;
export const Rocket = AK_ICONS.Rocket;
export const RotateCcw = AK_ICONS.RotateCcw;
export const Save = AK_ICONS.Save;
export const ScanLine = AK_ICONS.ScanLine;
export const ScrollText = AK_ICONS.ScrollText;
export const Search = AK_ICONS.Search;
export const Server = AK_ICONS.Server;
export const ServerCrash = AK_ICONS.ServerCrash;
export const Settings = AK_ICONS.Settings;
export const Shield = AK_ICONS.Shield;
export const ShieldAlert = AK_ICONS.ShieldAlert;
export const ShieldCheck = AK_ICONS.ShieldCheck;
export const Ship = AK_ICONS.Ship;
export const Smartphone = AK_ICONS.Smartphone;
export const Sparkles = AK_ICONS.Sparkles;
export const Square = AK_ICONS.Square;
export const SquareTerminal = AK_ICONS.SquareTerminal;
export const Sun = AK_ICONS.Sun;
export const Table2 = AK_ICONS.Table2;
export const Terminal = AK_ICONS.Terminal;
export const Trash2 = AK_ICONS.Trash2;
export const TriangleAlert = AK_ICONS.TriangleAlert;
export const Unlink = AK_ICONS.Unlink;
export const Unlock = AK_ICONS.Unlock;
export const Upload = AK_ICONS.Upload;
export const User = AK_ICONS.User;
export const UserPlus = AK_ICONS.UserPlus;
export const Users = AK_ICONS.Users;
export const UserX = AK_ICONS.UserX;
export const Wallet = AK_ICONS.Wallet;
export const Waypoints = AK_ICONS.Waypoints;
export const Workflow = AK_ICONS.Workflow;
export const Wrench = AK_ICONS.Wrench;
export const X = AK_ICONS.X;
export const XCircle = AK_ICONS.XCircle;
export const Zap = AK_ICONS.Zap;
