import { MapPin, MessagesSquare, Users } from 'lucide-react';
import { Post, Project } from '../types/app';

interface ProjectsViewProps {
  projects: Project[];
  posts: Post[];
  onOpenBoard: (projectId: string) => void;
}

export function ProjectsView({ projects, posts, onOpenBoard }: ProjectsViewProps) {
  const hiddenPostIds = new Set(
    posts.filter((p) => p.arStatus?.isReportedHidden).map((p) => p.id)
  );

  return (
    <section className="divide-y divide-stone-200/80 bg-white">
      {projects.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-stone-500">
          まだ活動はありません
        </div>
      ) : (
        projects.map((proj) => {
          const isPinHidden = Boolean(proj.sourcePostId && hiddenPostIds.has(proj.sourcePostId));
          return (
            <article
              key={proj.id}
              className="px-4 sm:px-5 py-5 space-y-3 hover:bg-stone-50/50 transition"
            >
              <div className="flex flex-col sm:flex-row gap-4">
                <img
                  src={proj.image}
                  alt={proj.title}
                  className="w-full sm:w-40 h-32 object-cover rounded-2xl border border-stone-200/80 shrink-0"
                />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {proj.municipality}
                      {!isPinHidden && proj.location?.spotName ? ` · ${proj.location.spotName}` : ''}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
                    {proj.title}
                  </h3>
                  <p className="text-stone-600 text-sm leading-relaxed">{proj.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                <div className="text-xs text-stone-500 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span className="font-bold text-stone-700">{proj.members.length}人</span>
                  <span className="truncate max-w-[260px]">
                    {proj.members.map((m) => m.name).join('・')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBoard(proj.id)}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full inline-flex items-center gap-1.5 text-xs sm:text-sm transition cursor-pointer shrink-0"
                >
                  <MessagesSquare className="w-3.5 h-3.5" />
                  <span>掲示板 ({proj.messages.length})</span>
                </button>
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
