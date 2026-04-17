// src/components/Flashcards.jsx
import { useMemo, useState } from "react";
import { Button } from "./button";

export default function Flashcards({ items = [] }) {
  // MCQ-only
  const mcqs = useMemo(
    () => (Array.isArray(items) ? items.filter((x) => x?.type === "mcq") : []),
    [items]
  );

  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState([]); // [{choice, correct}]
  const [showResults, setShowResults] = useState(false);

  const total = mcqs.length;
  const card = mcqs[i];

  const correctCount = useMemo(
    () => answers.reduce((acc, a) => acc + (a?.correct ? 1 : 0), 0),
    [answers]
  );

  function onPick(option) {
    if (!card) return;
    const correct = option === card.answer;
    setAnswers((prev) => {
      const next = [...prev];
      next[i] = { choice: option, correct };
      return next;
    });

    if (i + 1 >= total) {
      setShowResults(true);
    } else {
      setI((v) => v + 1);
    }
  }

  function resetQuiz() {
    setI(0);
    setAnswers([]);
    setShowResults(false);
  }

  if (!total) return <div className="text-white/80">No MCQs available.</div>;

  if (showResults) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <div className="text-xl font-semibold text-white/90">Results</div>
          <div className="mt-1 text-white/70">
            You scored <span className="font-semibold">{correctCount}</span> out
            of <span className="font-semibold">{total}</span> (
            {Math.round((correctCount / total) * 100)}%)
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={resetQuiz}>
              Reset Quiz
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {mcqs.map((q, idx) => {
            const ans = answers[idx];
            const isCorrect = ans?.correct;
            return (
              <div
                key={q.id || idx}
                className="rounded-xl border border-white/10 bg-white/5 p-4"
              >
                <div className="mb-2 text-xs text-white/60">
                  Question {idx + 1} of {total}
                </div>
                <div className="text-white/90">{q.question}</div>

                <div className="mt-3 grid gap-2">
                  {q.options?.map((opt) => {
                    const picked = ans?.choice === opt;
                    const stylePicked = picked
                      ? isCorrect
                        ? "border-green-400/50 bg-green-500/10"
                        : "border-rose-400/50 bg-rose-500/10"
                      : "bg-white/5";
                    return (
                      <div
                        key={opt}
                        className={`rounded-lg border border-white/10 px-3 py-2 text-sm ${stylePicked}`}
                      >
                        {opt}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 text-sm">
                  {isCorrect ? (
                    <span className="text-green-300">✓ Correct</span>
                  ) : (
                    <span className="text-rose-300">
                      ✕ Incorrect — Correct answer:{" "}
                      <span className="font-semibold text-white">
                        {q.answer}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom reset for easy reach */}
        <div className="pt-2">
          <Button variant="outline" onClick={resetQuiz}>
            Reset Quiz
          </Button>
        </div>
      </div>
    );
  }

  // In-progress view (no context shown)
  const pct = Math.round(((i + 1) / total) * 100);
  return (
    <div className="space-y-4">
      <div className="text-sm text-white/60">
        Progress {i + 1}/{total} • {pct}%
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div className="text-xs uppercase tracking-wide text-white/60 mb-2">
          Multiple Choice
        </div>
        <div className="text-lg text-white mb-4">{card.question}</div>

        <div className="grid gap-2">
          {card.options?.map((opt) => (
            <button
              key={opt}
              className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-left hover:bg-white/15"
              onClick={() => onPick(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// // src/components/Flashcards.jsx
// import { useMemo, useState } from "react";
// import { Button } from "./button.jsx";

// export default function Flashcards({ items = [] }) {
//   // MCQ-only (ignore any non-mcq just in case)
//   const mcqs = useMemo(
//     () => (Array.isArray(items) ? items.filter((x) => x?.type === "mcq") : []),
//     [items]
//   );

//   const [i, setI] = useState(0);
//   const [answers, setAnswers] = useState([]); // [{choice, correct:boolean}] per index
//   const [showResults, setShowResults] = useState(false);

//   const total = mcqs.length;
//   const card = mcqs[i];

//   const correctCount = useMemo(
//     () => answers.reduce((acc, a) => acc + (a?.correct ? 1 : 0), 0),
//     [answers]
//   );

//   function onPick(option) {
//     if (!card) return;
//     const correct = option === card.answer;
//     setAnswers((prev) => {
//       const next = [...prev];
//       next[i] = { choice: option, correct };
//       return next;
//     });

//     if (i + 1 >= total) {
//       setShowResults(true);
//     } else {
//       setI((v) => v + 1);
//     }
//   }

//   function restart() {
//     setI(0);
//     setAnswers([]);
//     setShowResults(false);
//   }

//   if (!total) return <div className="text-white/80">No MCQs available.</div>;

//   if (showResults) {
//     return (
//       <div className="space-y-6">
//         <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
//           <div className="text-xl font-semibold text-white/90">Results</div>
//           <div className="mt-1 text-white/70">
//             You scored <span className="font-semibold">{correctCount}</span> out
//             of <span className="font-semibold">{total}</span> (
//             {Math.round((correctCount / total) * 100)}%)
//           </div>
//           <div className="mt-4">
//             <Button variant="outline" onClick={restart}>
//               Restart Quiz
//             </Button>
//           </div>
//         </div>

//         <div className="space-y-3">
//           {mcqs.map((q, idx) => {
//             const ans = answers[idx];
//             const isCorrect = ans?.correct;
//             return (
//               <div
//                 key={q.id || idx}
//                 className="rounded-xl border border-white/10 bg-white/5 p-4"
//               >
//                 <div className="mb-2 text-xs text-white/60">
//                   Question {idx + 1} of {total}
//                 </div>
//                 <div className="text-white/90">{q.question}</div>

//                 <div className="mt-3 grid gap-2">
//                   {q.options?.map((opt) => {
//                     const picked = ans?.choice === opt;
//                     const stylePicked = picked
//                       ? isCorrect
//                         ? "border-green-400/50 bg-green-500/10"
//                         : "border-rose-400/50 bg-rose-500/10"
//                       : "bg-white/5";
//                     return (
//                       <div
//                         key={opt}
//                         className={`rounded-lg border border-white/10 px-3 py-2 text-sm ${stylePicked}`}
//                       >
//                         {opt}
//                       </div>
//                     );
//                   })}
//                 </div>

//                 <div className="mt-3 text-sm">
//                   {isCorrect ? (
//                     <span className="text-green-300">✓ Correct</span>
//                   ) : (
//                     <span className="text-rose-300">
//                       ✕ Incorrect — Correct answer:{" "}
//                       <span className="font-semibold text-white">
//                         {q.answer}
//                       </span>
//                     </span>
//                   )}
//                 </div>

//                 {q.context && (
//                   <div className="mt-2 text-xs text-white/60">
//                     Context: {q.context}
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </div>
//       </div>
//     );
//   }

//   // In-progress view
//   const pct = Math.round(((i + 1) / total) * 100);
//   return (
//     <div className="space-y-4">
//       <div className="text-sm text-white/60">
//         Progress {i + 1}/{total} • {pct}%
//       </div>

//       <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
//         <div className="text-xs uppercase tracking-wide text-white/60 mb-2">
//           Multiple Choice
//         </div>
//         <div className="text-lg text-white mb-4">{card.question}</div>

//         <div className="grid gap-2">
//           {card.options?.map((opt) => (
//             <button
//               key={opt}
//               className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-left hover:bg-white/15"
//               onClick={() => onPick(opt)}
//             >
//               {opt}
//             </button>
//           ))}
//         </div>

//         {card.context && (
//           <div className="mt-4 text-xs text-white/60">
//             Context: {card.context}
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }
