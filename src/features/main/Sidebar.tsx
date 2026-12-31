/** Sidebar of the main screen (App-13): views, notebooks and the account. */
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronRight, FileText, Settings } from "lucide-react";
import { commands, type Listing } from "../../ipc/bindings";
import { t } from "../../i18n";
import { shortcut } from "../../lib/platform";
import { WindowDrag } from "../../components/WindowDrag";
import { clampSidebar, SIDEBAR, visibleTree, type View } from "./model";

const HTTPS = "https://";
/** Pixels each arrow key moves the border. */
const KEY_STEP = 8;

export function Sidebar({
  listing,
  view,
  expanded,
  server,
  folder,
  width,
  onSelect,
  onToggle,
  onResize,
}: {
  listing: Listing | null;
  view: View;
  expanded: ReadonlySet<string>;
  server: string;
  folder: string;
  width: number;
  onSelect: (view: View) => void;
  onToggle: (path: string) => void;
  onResize: (width: number) => void;
}) {
  const settingsLabel = t("main.settingsHint", { shortcut: shortcut(",") });
  const tree = listing ? visibleTree(listing, expanded) : [];
  return (
    <nav className="side" aria-label={t("main.navigation")} style={{ width }}>
      <WindowDrag className="side-drag" />
      <button
        type="button"
        className={view.kind === "all" ? "nav on" : "nav"}
        aria-current={view.kind === "all" ? "true" : undefined}
        onClick={() => onSelect({ kind: "all" })}
      >
        <FileText size={16} strokeWidth={1.5} aria-hidden />
        <span className="name">{t("main.allNotes")}</span>
        <span className="cnt">{listing?.notes.length.toLocaleString("pt-BR") ?? ""}</span>
      </button>
      <div className="side-scroll">
        <div className="sect" id="notebooks">
          {t("main.notebooks")}
        </div>
        <div role="tree" aria-labelledby="notebooks">
          {tree.map((item) => {
            const selected = view.kind === "notebook" && view.path === item.path;
            return (
              <div
                key={item.path}
                role="treeitem"
                aria-level={item.level}
                aria-selected={selected}
                aria-expanded={item.hasChildren ? expanded.has(item.path) : undefined}
                className={selected ? "nav on" : "nav"}
                style={{ paddingLeft: 10 + (item.level - 1) * 18 }}
                tabIndex={0}
                onClick={() => onSelect({ kind: "notebook", path: item.path })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onSelect({ kind: "notebook", path: item.path });
                  if (e.key === "ArrowRight" && item.hasChildren && !expanded.has(item.path))
                    onToggle(item.path);
                  if (e.key === "ArrowLeft" && expanded.has(item.path)) onToggle(item.path);
                }}
              >
                {item.hasChildren ? (
                  <ChevronRight
                    className="chev"
                    size={12}
                    strokeWidth={1.5}
                    aria-hidden
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggle(item.path);
                    }}
                  />
                ) : (
                  item.arrowRoom && <span className="chev-space" />
                )}
                <span className="name">{item.name}</span>
                <span className="cnt">{item.count.toLocaleString("pt-BR")}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="side-foot">
        <div className="account">
          <div className="host">
            {server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server}
          </div>
          <div className="place">{t("main.folder", { folder })}</div>
        </div>
        <button
          type="button"
          className="ib"
          aria-label={settingsLabel}
          title={settingsLabel}
          onClick={() => void commands.settingsOpen()}
        >
          <Settings size={17} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <Resizer width={width} onResize={onResize} />
    </nav>
  );
}

/** The right border: drag it, or use the arrows; double click resets it. */
function Resizer({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const start = useRef<{ x: number; width: number } | null>(null);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, width };
  }
  function onPointerMove(e: PointerEvent) {
    if (start.current) onResize(clampSidebar(start.current.width + e.clientX - start.current.x));
  }
  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[e.key];
    if (step) onResize(clampSidebar(width + step));
  }
  const stop = () => {
    start.current = null;
  };
  return (
    <div
      className="side-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("main.sidebarWidth")}
      aria-valuemin={SIDEBAR.min}
      aria-valuemax={SIDEBAR.max}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={() => onResize(SIDEBAR.initial)}
      onKeyDown={onKeyDown}
    />
  );
}
