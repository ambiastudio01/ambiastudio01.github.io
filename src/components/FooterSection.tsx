import React, { useState } from 'react';
import { ArrowUpRight, Globe, Mail } from 'lucide-react';
import type { GitHubProfile } from '../types/github';
import {
  DEFAULT_SITE_HOST,
  DEFAULT_SITE_URL,
  GITHUB_OWNER,
  IS_DEFAULT_OWNER,
} from '../utils/githubOwner';
import { safeExternalUrl } from '../utils/githubLogic';

interface FooterSectionProps {
  profile: GitHubProfile | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getHostLabel(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return DEFAULT_SITE_HOST;
  }
}

export const FooterSection: React.FC<FooterSectionProps> = ({ profile }) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const displayName = profile?.name?.trim() || profile?.login || GITHUB_OWNER;
  const initials = getInitials(displayName);
  const profileUrl =
    safeExternalUrl(profile?.html_url) || `https://github.com/${encodeURIComponent(GITHUB_OWNER)}`;
  const siteUrl = safeExternalUrl(profile?.blog) || DEFAULT_SITE_URL;
  const siteLabel = getHostLabel(siteUrl);
  const contactEmail =
    profile?.email?.trim() || (IS_DEFAULT_OWNER ? 'tufaful.inbox@gmail.com' : '');
  const footerSummary = IS_DEFAULT_OWNER
    ? 'Available for full-stack web platforms, offline-first Android applications, and custom business software.'
    : profile?.bio?.trim() ||
      `Explore shipped projects, live documentation, and recent activity from @${GITHUB_OWNER}.`;
  const avatarUrl = safeExternalUrl(profile?.avatar_url);

  return (
    <footer
      id="contact"
      className="scroll-mt-20 border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            {avatarUrl && !avatarFailed ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-12 w-12 shrink-0 rounded-full border border-zinc-200 object-cover dark:border-zinc-800"
              />
            ) : (
              <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-sm font-bold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {initials}
              </div>
            )}

            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                {displayName}
              </h2>
              <p className="mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                {footerSummary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-1.5 text-zinc-700 transition-colors hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>{contactEmail}</span>
              </a>
            )}

            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-700 transition-colors hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400"
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>{siteLabel}</span>
            </a>

            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 transition-colors hover:text-blue-500 dark:text-blue-400"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-6 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span>
              © <span className="tabular-nums">{new Date().getFullYear()}</span> MD Tufaful Ambia
            </span>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/tufaful"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="MD Tufaful Ambia on GitHub (@tufaful)"
              className="whitespace-nowrap font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
            >
              @tufaful
            </a>
          </p>
          <p className="flex items-center gap-1.5">
            <span>Released under the</span>
            <a
              href="https://github.com/tufaful/tufaful.github.io/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
            >
              MIT License
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
