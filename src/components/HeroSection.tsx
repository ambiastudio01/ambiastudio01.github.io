import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Mail } from 'lucide-react';
import heroBannerImg from '../assets/images/hero_developer_banner.webp';
import type { GitHubProfile } from '../types/github';
import { DEFAULT_SITE_HOST, GITHUB_OWNER, IS_DEFAULT_OWNER } from '../utils/githubOwner';
import { safeExternalUrl } from '../utils/githubLogic';

interface HeroSectionProps {
  profile: GitHubProfile | null;
  onExploreProjects?: () => void;
}

function formatEditorialBio(rawBio: string | null | undefined): string {
  const fallback = IS_DEFAULT_OWNER
    ? 'Building offline-first Android applications, retail ERP platforms, and dependable full-stack web systems.'
    : `Open-source projects, documentation, releases, and source code synced directly from @${GITHUB_OWNER} on GitHub.`;
  const trimmed = rawBio?.trim();
  if (!trimmed) return fallback;
  return trimmed.replace(/\s*\|\s*/g, ' · ');
}

export const HeroSection: React.FC<HeroSectionProps> = ({ profile, onExploreProjects }) => {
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
      className="mx-auto max-w-6xl border-b border-zinc-200 px-5 pt-10 pb-12 sm:px-6 sm:pt-12 sm:pb-14 lg:px-8 lg:pt-14 lg:pb-16 dark:border-zinc-800"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400">
            {eyebrowText}
          </p>

          <h1 className="font-display mt-3 text-[clamp(2.25rem,4.4vw,3.75rem)] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-zinc-950 dark:text-zinc-50">
            Software built directly in the open.
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            {bioText}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-5 lg:pb-1">
          <a
            href="#projects"
            onClick={(event) => {
              if (onExploreProjects) {
                event.preventDefault();
                onExploreProjects();
              }
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-medium whitespace-nowrap text-zinc-50 transition-colors duration-150 hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-blue-500 dark:hover:text-white"
          >
            <span>Explore Projects</span>
            <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
          </a>

          {contactEmail ? (
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium whitespace-nowrap text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Email Me</span>
            </a>
          ) : (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium whitespace-nowrap text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:decoration-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
            >
              <span>GitHub Profile</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      <div className="mt-8 sm:mt-10">
        <div className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-[#040b1a] sm:aspect-[5/2] lg:aspect-[3/1] dark:border-zinc-800">
          {!imageFailed ? (
            <img
              src={heroBannerImg}
              alt="Full-stack software engineering, cloud architecture, Linux, Docker, and GitHub ecosystem panoramic banner"
              width={1800}
              height={600}
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover object-[58%_center] lg:object-center"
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
    </section>
  );
};
