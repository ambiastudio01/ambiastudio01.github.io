import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Mail } from 'lucide-react';
import heroStudioImg from '../assets/images/hero_developer_workspace_1797700648582.jpg';
import type { GitHubProfile } from '../types/github';
import { DEFAULT_SITE_HOST, GITHUB_OWNER, IS_DEFAULT_OWNER } from '../utils/githubOwner';
import { safeExternalUrl } from '../utils/githubLogic';

interface HeroSectionProps {
  profile: GitHubProfile | null;
}

function formatEditorialBio(rawBio: string | null | undefined): string {
  const fallback = IS_DEFAULT_OWNER
    ? 'Building offline-first Android applications, retail ERP platforms, and dependable full-stack web systems.'
    : `Open-source projects, documentation, releases, and source code synced directly from @${GITHUB_OWNER} on GitHub.`;
  const trimmed = rawBio?.trim();
  if (!trimmed) return fallback;
  return trimmed.replace(/\s*\|\s*/g, ' · ');
}

export const HeroSection: React.FC<HeroSectionProps> = ({ profile }) => {
  const [imageFailed, setImageFailed] = useState(false);

  const bioText = formatEditorialBio(profile?.bio);
  const contactEmail =
    profile?.email?.trim() || (IS_DEFAULT_OWNER ? 'tufaful.inbox@gmail.com' : '');
  const profileUrl =
    safeExternalUrl(profile?.html_url) || `https://github.com/${encodeURIComponent(GITHUB_OWNER)}`;

  const eyebrowText = IS_DEFAULT_OWNER
    ? 'Full-Stack Web · Android · Offline-First'
    : profile?.location?.trim()
      ? `Open-Source Developer · ${profile.location.trim()}`
      : 'Open-Source Developer · GitHub Portfolio';

  return (
    <section
      id="top"
      className="mx-auto max-w-6xl border-b border-zinc-200 px-5 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-16 lg:px-8 lg:pt-20 lg:pb-20 dark:border-zinc-800"
    >
      <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="flex flex-col justify-center lg:col-span-7">
          <p className="font-mono text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400">
            {eyebrowText}
          </p>

          <h1 className="font-display mt-4 text-[clamp(2.25rem,4.6vw,4rem)] leading-[1.05] font-bold tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
            Software built directly in the open.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            {bioText}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-6">
            <a
              href="#projects"
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-5 py-3 text-sm font-medium text-zinc-50 transition-colors duration-150 hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-blue-500 dark:hover:text-white"
            >
              <span>Explore Projects</span>
              <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
            </a>

            {contactEmail ? (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Email Me</span>
              </a>
            ) : (
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
              >
                <span>GitHub Profile</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-900 sm:h-80 lg:h-full lg:min-h-[340px] dark:border-zinc-800">
            {!imageFailed ? (
              <img
                src={heroStudioImg}
                alt="Minimalist software developer workstation with laptop, mechanical keyboard, Android phone, and engineering notebook on a dark slate desk"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-blue-950 p-8">
                <p className="font-mono text-xs tracking-widest text-zinc-400">
                  {DEFAULT_SITE_HOST}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
