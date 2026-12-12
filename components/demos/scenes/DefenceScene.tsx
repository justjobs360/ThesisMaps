import React from 'react';
import { Sparkles } from 'lucide-react';
import { Tag, at, SceneFrame } from '../kit';

/**
 * Prepare your defence (16s). Mirrors Defence Readiness: the black "Stage" bar,
 * Likely Viva Questions with a suggested answer each, and panels for challenges
 * and contradicting findings drawn from the library. Sample content.
 */

const QUESTIONS = [
  { q: 'Why transformers over recurrent models for long documents?', a: 'Attention connects distant sentences directly, without stepping through the text (Vaswani 2017).' },
  { q: 'How does your evaluation avoid few-shot bias (Brown 2020)?', a: 'Hold out the tuning prompts and report results across several prompt formats.' },
  { q: 'Why fine-tune with LoRA rather than update every weight?', a: 'It trains a small share of the weights, and Hu 2021 reports close-to-full quality.' },
];
const Q_AT = [26, 36, 46];

const SIDE = [
  { tag: 'Challenge', tone: 'danger' as const, title: 'Language Models are Few-Shot Learners', year: 2020, at: 58 },
  { tag: 'Contradicts', tone: 'accent' as const, title: 'Training Language Models to Follow Instructions', year: 2022, at: 66 },
  { tag: 'Critique', tone: 'ink' as const, title: 'Chain-of-Thought Prompting Elicits Reasoning', year: 2022, at: 74 },
];

const COL_L = 24;
const COL_W = 440;
const COL_R = 480;

export default function DefenceScene() {
  return (
    <SceneFrame label="Defence ready">
      <div className="absolute left-6 right-6 top-3 h-8 bg-black px-4 flex items-center justify-between">
        <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-white">Stage // Defence Preparation</p>
        <span className="d-fade flex items-center gap-1.5 text-[10px] font-sans font-black uppercase tracking-widest text-accent" style={at(20, 0.3)}>
          <Sparkles size={11} strokeWidth={2.5} aria-hidden /> AI-Generated
        </span>
      </div>

      {/* Working */}
      <div className="d-off absolute left-6 right-6 top-[60px]" style={at(20, 0.2)}>
        <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black/50">
          Generating your personalized defence analysis<span className="d-blink">…</span>
        </p>
        <div className="mt-4 grid grid-cols-[440px_1fr] gap-4">
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[84px] border-2 border-black p-4">
                <div className="h-3 w-3/4 bg-black/10" />
                <div className="mt-3 h-3 w-full bg-black/10" />
              </div>
            ))}
          </div>
          <div className="h-[276px] border-2 border-black p-4">
            <div className="h-3 w-1/2 bg-black/10" />
            <div className="mt-4 h-3 w-full bg-black/10" />
            <div className="mt-3 h-3 w-5/6 bg-black/10" />
          </div>
        </div>
      </div>

      {/* Questions */}
      <section className="d-fade absolute top-[60px]" style={{ ...at(22, 0.3), left: COL_L, width: COL_W }}>
        <h3 className="font-serif text-[15px] font-black uppercase tracking-tight text-black pb-1.5 border-b-2 border-black">Likely Viva Questions</h3>
      </section>
      {QUESTIONS.map((x, i) => (
        <article
          key={x.q}
          className="d-up absolute bg-white border-2 border-black shadow-impact px-4 py-2.5"
          style={{ ...at(Q_AT[i]!, 0.45), left: COL_L, width: COL_W, top: 96 + i * 100, height: 90 }}
        >
          <p className="text-[12.5px] font-sans font-black leading-snug text-black">
            Q{i + 1}. {x.q}
          </p>
          <p className="mt-1.5 text-[11px] font-sans leading-relaxed text-black/70">
            <span className="font-black text-accent uppercase tracking-wider text-[9px]">Defence · </span>
            {x.a}
          </p>
        </article>
      ))}

      {/* Challenges from the library */}
      <section className="d-fade absolute top-[60px]" style={{ ...at(52, 0.3), left: COL_R, width: 292 }}>
        <h3 className="font-serif text-[15px] font-black uppercase tracking-tight text-black pb-1.5 border-b-2 border-black">From your own papers</h3>
      </section>
      {SIDE.map((s, i) => (
        <article key={s.title} className="d-up absolute border-b border-black/20 pb-2" style={{ ...at(s.at, 0.45), left: COL_R, width: 292, top: 98 + i * 92, height: 80 }}>
          <Tag tone={s.tone}>{s.tag}</Tag>
          <p className="mt-2 text-[11px] font-sans font-black uppercase tracking-tight text-black line-clamp-2">{s.title}</p>
          <p className="mt-0.5 text-[10px] font-sans font-bold text-black/50">{s.year}</p>
        </article>
      ))}
    </SceneFrame>
  );
}
