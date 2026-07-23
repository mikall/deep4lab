import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { ListTree } from "lucide-react";

import { cn } from "#/utils/utils";

import { NoFileSelectedMessage } from "#/components/features/files-tab/no-file-selected-message";
import { I18nKey } from "#/i18n/declaration";
import { useFilesTabStore } from "#/stores/files-tab-store";
import { useWorkspaceFiles } from "#/hooks/query/use-workspace-files";
import { useWorkspaceFileContent } from "#/hooks/query/use-workspace-file-content";
import { useAutoRefreshFilesOnEdit } from "#/hooks/use-auto-refresh-files-on-edit";
import { useUnifiedGetGitChanges } from "#/hooks/query/use-unified-get-git-changes";
import { useOptionalConversationId } from "#/hooks/use-conversation-id";
import { useConversationLocalStorageState } from "#/utils/conversation-local-storage";
import {
  useWorkspaceMutationCounter,
  withWorkspaceCacheBuster,
} from "#/stores/use-workspace-mutation-counter";
import { sortFilesByPriority } from "#/utils/file-priority";
import { FileTreeView } from "#/components/features/files-tab/file-tree-view";
import { FileContentViewer } from "#/components/features/files-tab/file-content-viewer";
import { SegmentedToggle } from "#/components/features/files-tab/segmented-toggle";
import type { ViewMode } from "#/components/features/files-tab/view-mode";
import RefreshIcon from "#/icons/u-refresh.svg?react";
import LinkExternalIcon from "#/icons/link-external.svg?react";

function FilesTab() {
  const { t } = useTranslation("openhands");

  // Keep the list / content / diff caches fresh as the agent writes files.
  useAutoRefreshFilesOnEdit();

  const { conversationId } = useOptionalConversationId();
  const { state: persistedState, setFilesTabContentViewMode } =
    useConversationLocalStorageState(conversationId ?? "");

  const contentViewMode = persistedState.filesTabContentViewMode;

  // Vista fissa sui file: il selettore Diff/Commits e' stato rimosso, quindi
  // non servono piu' le sonde su sorgente allegata e cronologia dei commit.
  const activeView: "on" | "off" | "commits" = "off";

  // Collapsed by default — the quick-access pill row at the top is usually
  // enough; the user can expand the tree on demand.
  const [isTreeVisible, setIsTreeVisible] = useState(true);

  const filesQuery = useWorkspaceFiles();
  const paths = useMemo(() => filesQuery.data ?? [], [filesQuery.data]);
  // L'elenco contiene anche le directory (marcate con "/" finale): servono
  // all'albero, ma non ai chip di accesso rapido ne' all'anteprima.
  const filePaths = useMemo(
    () => paths.filter((p) => !p.endsWith("/")),
    [paths],
  );

  const storedSelectedPath = useFilesTabStore((s) => s.selectedPath);
  const selectedConversationId = useFilesTabStore(
    (s) => s.selectedConversationId,
  );
  const setSelectedPath = useFilesTabStore((s) => s.setSelectedPath);

  // A selection is scoped to the conversation it was made in. Ignore a path
  // that belongs to a different conversation so we never try to open a file
  // that only exists in the previous conversation's workspace (issue #1350).
  // The auto-select effect below then picks this conversation's top file.
  const selectedPath =
    selectedConversationId === conversationId ? storedSelectedPath : null;

  // Tag every selection with the active conversation so it can't leak into
  // the next one. FileQuickRow / FileTreeView call this with just the path.
  const handleSelectFile = useCallback(
    (path: string) => setSelectedPath(path, conversationId),
    [conversationId, setSelectedPath],
  );

  // Pre-fetch the selected file's content here too so the toolbar's
  // "open in new window" link can reach for its `staticUrl`. react-query
  // dedupes against `FileContentViewer`'s identical call, so this costs
  // nothing extra.
  const selectedFileContent = useWorkspaceFileContent(selectedPath);
  const mutationCounter = useWorkspaceMutationCounter((state) => state.count);
  const selectedFileStaticUrl = withWorkspaceCacheBuster(
    selectedFileContent.data?.staticUrl ?? null,
    mutationCounter,
  );

  useEffect(() => {
    if (selectedConversationId === conversationId) return;
    setSelectedPath(null, conversationId);
  }, [selectedConversationId, conversationId, setSelectedPath]);

  // Auto-select the highest-priority file the first time we load the list,
  // so users see something useful immediately.
  useEffect(() => {
    if (selectedPath || filePaths.length === 0) return;
    const [first] = sortFilesByPriority(filePaths);
    if (first) setSelectedPath(first, conversationId);
  }, [filePaths, selectedPath, conversationId, setSelectedPath]);

  // Refresh button: covers the diff view (git changes) and the file viewer
  // (workspace listing + cached file contents). Lives in this toolbar — not
  // in the outer ConversationTabs bar — so it sits with the other
  // files-tab-local controls.
  const queryClient = useQueryClient();
  const { refetch: refetchGitChanges, isFetching: isFetchingGitChanges } =
    useUnifiedGetGitChanges();
  const refreshFiles = () => {
    refetchGitChanges();
    queryClient.invalidateQueries({ queryKey: ["workspace-files"] });
    queryClient.invalidateQueries({ queryKey: ["workspace-file-content"] });
    queryClient.invalidateQueries({ queryKey: ["git_commits"] });
  };

  return (
    <main
      className="h-full w-full flex flex-col items-stretch"
      data-testid="files-tab"
    >
      {/* Top toolbar: diff/files + rich/plain toggles (left-aligned) plus
          the refresh button on the right. */}
      <div className="flex items-center gap-3 px-3 py-1.5 border-b border-[var(--oh-border)]">
        {activeView === "off" && (
          <button
            type="button"
            onClick={() => setIsTreeVisible((prev) => !prev)}
            data-testid="files-tab-tree-toggle"
            aria-pressed={isTreeVisible}
            aria-label={t(
              isTreeVisible
                ? I18nKey.FILES$HIDE_FILE_TREE
                : I18nKey.FILES$SHOW_FILE_TREE,
            )}
            title={t(
              isTreeVisible
                ? I18nKey.FILES$HIDE_FILE_TREE
                : I18nKey.FILES$SHOW_FILE_TREE,
            )}
            className={cn(
              "shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md cursor-pointer",
              "text-[var(--oh-text-tertiary)] hover:bg-tertiary",
              isTreeVisible && "bg-[var(--oh-surface-raised)]",
            )}
          >
            <ListTree className="w-3 h-3" aria-hidden strokeWidth={2} />
          </button>
        )}
        {activeView === "off" && (
          <SegmentedToggle<ViewMode>
            ariaLabel={t(I18nKey.FILES$RICH)}
            testId="files-tab-content-mode-toggle"
            value={contentViewMode}
            options={[
              { value: "rich", label: t(I18nKey.FILES$RICH) },
              { value: "plain", label: t(I18nKey.FILES$PLAIN) },
            ]}
            onChange={setFilesTabContentViewMode}
          />
        )}

        <div className="ml-auto flex items-center gap-1">
          {/* Open the currently-selected file in a new browser tab. Only
              meaningful while we're showing a file (not the diff view) and
              we've resolved its staticUrl from the workspace fileserver. */}
          {activeView === "off" && selectedFileStaticUrl && (
            <a
              href={selectedFileStaticUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(I18nKey.FILES$OPEN_IN_NEW_WINDOW)}
              title={t(I18nKey.FILES$OPEN_IN_NEW_WINDOW)}
              data-testid="files-tab-open-in-new-window"
              className="flex items-center justify-center w-[26px] py-1 rounded-[7px] hover:bg-[var(--oh-interactive-hover)] cursor-pointer text-white"
            >
              <LinkExternalIcon width={14} height={14} />
            </a>
          )}
          <button
            type="button"
            onClick={refreshFiles}
            disabled={isFetchingGitChanges}
            aria-label={t(I18nKey.FILES$REFRESH)}
            title={t(I18nKey.FILES$REFRESH)}
            data-testid="files-tab-refresh"
            className="flex items-center justify-center w-[26px] py-1 rounded-[7px] hover:enabled:bg-[var(--oh-interactive-hover)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshIcon
              width={12.75}
              height={15}
              color="#ffffff"
              className={isFetchingGitChanges ? "animate-spin" : ""}
            />
          </button>
        </div>
      </div>

      {activeView === "off" && (
        <div className="flex flex-1 flex-col min-h-0">
          {filesQuery.isLoading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-[var(--oh-muted)]">
              {t(I18nKey.FILES$LOADING_FILES)}
            </div>
          ) : (
            <>
              <div className="flex h-full min-h-0 flex-1">
                {isTreeVisible && (
                  <aside
                    className="w-56 shrink-0 border-r border-[var(--oh-border)] overflow-y-auto custom-scrollbar-always"
                    data-testid="files-tab-tree"
                  >
                    <FileTreeView
                      paths={paths}
                      selectedPath={selectedPath}
                      onSelectFile={handleSelectFile}
                    />
                  </aside>
                )}
                <section
                  className="flex h-full min-h-0 min-w-0 flex-1 flex-col"
                  data-testid="files-tab-content"
                >
                  {selectedPath ? (
                    <FileContentViewer
                      path={selectedPath}
                      viewMode={contentViewMode}
                    />
                  ) : (
                    <NoFileSelectedMessage />
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}

export default FilesTab;
