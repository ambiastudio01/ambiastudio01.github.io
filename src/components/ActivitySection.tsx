import React from 'react';
import { ArrowUpRight, FolderPlus, GitCommit, Tag } from 'lucide-react';
import type { ActivityItem } from '../types/github';
import { formatShortDate, prettifyRepoTitle } from '../utils/githubLogic';

interface ActivitySectionProps {
  items: ActivityItem[];
  loading: boolean;
}

export const ActivitySection: React.FC<ActivitySectionProps> = ({ items, loading }) => {
  return (
    <section
      id="activity"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-zinc-200 px-5 py-16 sm:px-6 lg:px-8 dark:border-zinc-800"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-50">
            Recent Activity
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Latest releases, new repositories, and code updates.
          </p>
        </div>
      </div>

      <div className="mt-8">
        {loading && !items.length && (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800"
              >
                <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-4 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        )}

        {!loading && items.length === 0 && (
          <p className="py-6 text-sm text-zinc-500 dark:text-zinc-400">
            No recent public updates right now.
          </p>
        )}

        {items.length > 0 && (
          <ol className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {items.map((item) => {
              const Icon =
                item.kind === 'release' ? Tag : item.kind === 'create' ? FolderPlus : GitCommit;

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex max-w-full items-center gap-1.5 text-sm text-zinc-600 transition-colors hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400"
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0 text-zinc-400">·</span>
                      <span className="truncate font-semibold text-zinc-950 transition-colors group-hover:text-blue-600 dark:text-zinc-50 dark:group-hover:text-blue-400">
                        {prettifyRepoTitle(item.repoName)}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                    </a>
                  </div>
                  <time
                    dateTime={item.isoDate}
                    className="font-mono shrink-0 pl-7 text-xs text-zinc-500 sm:pl-0 dark:text-zinc-400"
                  >
                    {formatShortDate(item.isoDate)}
                  </time>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};
