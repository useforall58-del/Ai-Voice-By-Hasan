import React from "react";
import { Upload } from "lucide-react";
import { WorkspaceView } from "../types";

interface TopBarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  onImportClick: () => void;
  libraryCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  onImportClick,
  libraryCount,
}) => {
  const navItems: Array<{ id: WorkspaceView; label: string }> = [
    { id: "studio", label: "Document Studio" },
    { id: "dialogue", label: "Dialogue Script" },
    {
      id: "library",
      label: libraryCount > 0 ? `Audio Library (${libraryCount})` : "Audio Library",
    },
  ];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-6 lg:px-8 flex items-center justify-between gap-8">
      <button
        type="button"
        onClick={() => onSelectView("studio")}
        className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
      >
        Cadence
      </button>

      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-6 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                isActive
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onImportClick}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 active:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
        >
          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Import Document</span>
        </button>
      </div>
    </header>
  );
};
