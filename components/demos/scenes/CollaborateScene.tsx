import React from 'react';
import { Clock, UserPlus } from 'lucide-react';
import { Eyebrow, Pointer, SceneFrame, Typed, at, body } from '../kit';

/**
 * Work with your supervisor (14s). Mirrors Collaborate: Invite member opens the
 * invite dialog (email and role), the new member lands in Members as an Editor,
 * and comments appear in Recent Activity. Names are made up.
 */

const EMAIL = 'supervisor@university.edu';
const CARD = { top: 96, h: 280, w: 366 };
const MODAL = { w: 360, h: 274, top: 66 };
const modalLeft = (796 - MODAL.w) / 2;

export default function CollaborateScene() {
  return (
    <>
      <SceneFrame label="Collaborate">
        <div className="absolute left-6 right-6 top-4 flex items-start justify-between">
          <div>
            <h2 className="font-serif text-[24px] leading-none text-black">Collaborate</h2>
            <p className="mt-1.5 text-[12px] font-sans text-black/55">Invite supervisors and peers to annotate papers and review your outline.</p>
          </div>
          <span className="h-9 px-4 shrink-0 bg-black text-white text-[11px] font-sans font-bold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
            <UserPlus size={14} strokeWidth={2} aria-hidden /> Invite member
          </span>
        </div>

        {/* Members */}
        <section className="absolute left-6 bg-white border-2 border-black shadow-impact p-5" style={{ top: CARD.top, width: CARD.w, height: CARD.h }}>
          <h3 className="font-serif text-[16px] font-black uppercase tracking-tight text-black pb-2 mb-4 border-b-2 border-black">Members</h3>
          <div className="absolute left-5 right-5 top-[76px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 border-2 border-black flex items-center justify-center text-[11px] font-black text-black font-sans shrink-0">PN</div>
              <div className="min-w-0">
                <p className="text-[12px] font-sans font-black uppercase tracking-tight text-black truncate">Priya N.</p>
                <p className="text-[10px] text-black/50 font-sans truncate">priya@university.edu</p>
              </div>
            </div>
            <span className="inline-flex items-center px-3 py-1 text-[9px] font-black font-sans uppercase tracking-[0.15em] bg-white text-black/40 border-2 border-black shadow-[1px_1px_0_#000]">Viewer</span>
          </div>
          <div className="d-up absolute left-5 right-5 top-[140px] flex items-center justify-between gap-3" style={at(53, 0.45)}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 border-2 border-black flex items-center justify-center text-[11px] font-black text-black font-sans shrink-0">DR</div>
              <div className="min-w-0">
                <p className="text-[12px] font-sans font-black uppercase tracking-tight text-black truncate">Dr. Rivera</p>
                <p className="text-[10px] text-black/50 font-sans truncate">{EMAIL}</p>
              </div>
            </div>
            <span className="inline-flex items-center px-3 py-1 text-[9px] font-black font-sans uppercase tracking-[0.15em] bg-accent text-white border-2 border-black shadow-[1px_1px_0_#000]">Editor</span>
          </div>
        </section>

        {/* Activity */}
        <section className="absolute right-6 bg-white border-2 border-black shadow-impact p-5" style={{ top: CARD.top, width: CARD.w, height: CARD.h }}>
          <h3 className="font-serif text-[16px] font-black uppercase tracking-tight text-black pb-2 mb-4 border-b-2 border-black">Recent Activity</h3>
          <p className="d-off text-[10px] text-black/40 font-bold uppercase tracking-widest py-6 text-center border-2 border-dashed border-black" style={at(66, 0.25)}>
            No activity yet — comments on papers will appear here.
          </p>
          {[
            { who: 'Dr. Rivera', text: 'Does Brown 2020 still hold for low-resource data?', when: 'just now', at: 66, top: 76 },
            { who: 'You', text: 'Added Ouyang 2022 to the review. Evidence is in chapter 2.', when: 'just now', at: 80, top: 148 },
          ].map((c) => (
            <div key={c.who} className="d-up absolute left-5 right-5 flex items-start gap-3" style={{ ...at(c.at, 0.45), top: c.top }}>
              <Clock size={14} strokeWidth={2} className="text-black mt-0.5 shrink-0" aria-hidden />
              <div className="min-w-0">
                <p className="text-[12px] font-sans text-black">
                  <span className="font-black uppercase tracking-tight">{c.who}</span> <span className="text-black/60">commented: “{c.text}”</span>
                </p>
                <p className="text-[10px] text-black/40 font-sans mt-0.5">{c.when}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Invite dialog */}
        <div className="d-fade absolute inset-0 z-30" style={at(13, 0.01)}>
          <div className="d-off absolute inset-0" style={at(51, 0.25)}>
            <div className="d-fade absolute inset-0 bg-black/45" style={at(13, 0.25)} />
            <div
              className="d-up absolute bg-white border-2 border-black shadow-impact"
              style={{ ...at(13.5, 0.35), left: modalLeft, top: MODAL.top, width: MODAL.w, height: MODAL.h }}
            >
              <p className="absolute left-5 top-5 font-serif text-[18px] leading-none text-black">Invite Member</p>
              <p className="absolute left-5 top-[46px] text-[11px] font-sans text-black/55">Add a collaborator by email and assign a role.</p>
              <Eyebrow className="absolute left-5 top-[78px]">Email</Eyebrow>
              <div className="absolute left-5 right-5 top-[94px] h-10 border-2 border-accent flex items-center px-3 text-[12px] font-sans text-black">
                <Typed text={EMAIL} from={18} to={33} />
                <span className="d-blink w-[1.5px] h-4 ml-0.5 bg-black" aria-hidden />
              </div>
              <Eyebrow className="absolute left-5 top-[148px]">Role</Eyebrow>
              <div className="absolute left-5 right-5 top-[164px] h-10 border-2 border-black px-3 text-[12px] font-sans font-bold text-black">
                <span className="relative block h-full leading-[36px]">
                  Viewer
                  <span className="d-fade absolute inset-0 bg-white" style={at(38, 0.2)}>Editor</span>
                </span>
              </div>
              <div className="absolute left-5 right-5 top-[220px] h-10 bg-black text-white text-[11px] font-sans font-black uppercase tracking-widest flex items-center justify-center">Send Invite</div>
            </div>
          </div>
        </div>
      </SceneFrame>
      <Pointer
        from={body(560, 250)}
        moves={[
          { at: 3, len: 1.2, to: body(722, 34) },
          { at: 40, len: 1.2, to: body(796 / 2, MODAL.top + 240) },
        ]}
        presses={[12.2, 49.6]}
        showAt={2}
        hideAt={58}
      />
    </>
  );
}
